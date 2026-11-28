import { useEffect, useRef, useState } from 'react'
import { answerBriefingQuestion, buildTrendSummary } from '../lib/analytics.js'
import { SAMPLES } from '../lib/demo.js'
import { backToCapture, emptyPatient, fromPicker, newSession, pickerNow, previewPatient, start, step } from '../lib/engine.js'
import { P, pick } from '../lib/phrases.js'
import { scanSensitive } from '../lib/sensitive.js'
import { buildCase, loadCases, loadVaccines, saveCase } from '../lib/storage.js'
import { detectVoiceCommand, parseYesNo } from '../lib/text.js'
import { ageInMonths, evaluateVaccines, patientVaccineKey } from '../lib/vaccines.js'
import { playHeardChime, playListenChime, playSavedChime } from '../speech/chimes.js'
import { createAdapter, realSpeechSupported } from '../speech/index.js'
import { MicMeter } from '../speech/micMeter.js'
import { cancelSpeech, checkVoices, getTtsStatus, primeTts, speakText, subscribeTts } from '../speech/tts.js'

const SILENCE_MS = 6000
const MAX_SILENCE_PROMPTS = 3

// Orchestrates one visit: speak -> listen -> engine step -> speak ... It owns
// all the audio side effects; the dialogue itself lives in lib/engine.js.
export function useSaathi({ ptt, privateMode, headphonesOk, online, onCommand }) {
  const [status, setStatus] = useState('idle') // idle | speaking | listening | hearing | waiting
  const [running, setRunning] = useState(false)
  const [say, setSay] = useState([P.greeting])
  const [transcript, setTranscript] = useState('')
  const [patient, setPatient] = useState(emptyPatient())
  const [result, setResult] = useState(null)
  const [picker, setPicker] = useState(false)
  const [expect, setExpect] = useState('free')
  const [lang, setLangState] = useState('hi')
  const [notice, setNotice] = useState(null)
  const [demoActive, setDemoActive] = useState(false)
  const [voice, setVoice] = useState(getTtsStatus)
  const [photo, setPhotoState] = useState(null)
  const [disambiguate, setDisambiguate] = useState(null)
  const [briefingMode, setBriefingMode] = useState(false)

  const sessionRef = useRef(newSession('hi'))
  const photoRef = useRef(null)
  const setPhoto = (p) => {
    photoRef.current = p
    setPhotoState(p)
  }
  const adapterRef = useRef(null)
  const [meter] = useState(() => new MicMeter())
  const meterRef = useRef(meter)
  const runRef = useRef(0)
  const ctlRef = useRef(null)
  const pendingTapRef = useRef(null)
  const heldRef = useRef(false)
  const skipRef = useRef(false)
  const sleepRef = useRef(null)
  const lastSayRef = useRef([P.greeting])
  const brokenRef = useRef(false)
  const mockRef = useRef(false)
  const demoIdx = useRef(0)
  const optsRef = useRef({})
  useEffect(() => {
    optsRef.current = { ptt, privateMode, headphonesOk, online, onCommand }
  })

  const canChime = () => !(optsRef.current.privateMode && !optsRef.current.headphonesOk)

  useEffect(() => {
    checkVoices()
    const unsub = subscribeTts(setVoice)
    return () => {
      unsub()
      runRef.current++
      adapterRef.current?.abort()
      cancelSpeech()
      meter.stop()
    }
  }, [meter])

  const syncSession = (s) => {
    sessionRef.current = s
    setLangState(s.lang)
    if (s.current.kind === 'disambiguate') {
      setDisambiguate({
        candidate: s.current.candidates[s.current.index],
        index: s.current.index,
        total: s.current.candidates.length,
      })
    } else {
      setDisambiguate(null)
    }
  }

  // ---- speaking ---------------------------------------------------------------

  const speak = async (phrases, runId, { remember = true } = {}) => {
    if (remember) lastSayRef.current = phrases
    const shown = []
    for (const ph of phrases) {
      if (runId !== runRef.current) return false
      shown.push(ph)
      setSay([...shown])
      setStatus('speaking')
      const o = optsRef.current
      const text = pick(ph, sessionRef.current.lang)
      if (o.privateMode && !o.headphonesOk) {
        // Nothing is voiced aloud until the ASHA confirms headphones; she can still read the screen.
        await new Promise((resolve) => {
          sleepRef.current = resolve
          setTimeout(resolve, Math.min(3500, 1200 + text.length * 45))
        })
      } else {
        await speakText(ph, { lang: sessionRef.current.lang })
      }
      if (skipRef.current) {
        skipRef.current = false
        break
      }
    }
    return runId === runRef.current
  }

  const stopSpeaking = () => {
    cancelSpeech()
    sleepRef.current?.()
  }

  // ---- listening --------------------------------------------------------------

  const listenOnce = (runId) =>
    new Promise((resolve) => {
      const { ptt: isPtt } = optsRef.current
      const adapter = adapterRef.current
      const meter = meterRef.current
      const session = sessionRef.current
      let finished = false
      let heard = false
      let restarts = 0
      let silenceTimer = null

      const finish = (r) => {
        if (finished) return
        finished = true
        clearTimeout(silenceTimer)
        ctlRef.current = null
        adapter.abort()
        setStatus((s) => (s === 'listening' || s === 'hearing' || s === 'waiting' ? 'idle' : s))
        resolve(r)
      }

      if (pendingTapRef.current) {
        const tap = pendingTapRef.current
        pendingTapRef.current = null
        return finish(tap)
      }
      if (runId !== runRef.current) return resolve({ cancelled: true })

      ctlRef.current = { finish }

      if (brokenRef.current) {
        // No working microphone: wait for on-screen taps only.
        setStatus('idle')
        return
      }

      // After two failed attempts, try the other language model once.
      const primary = session.lang === 'en' ? 'en-IN' : 'hi-IN'
      const alternate = primary === 'hi-IN' ? 'en-IN' : 'hi-IN'
      const locale = session.unclear >= 2 ? alternate : primary

      const begin = () => {
        if (finished) return
        meter.reset()
        if (canChime()) playListenChime()
        setStatus('listening')
        adapter.start({
          lang: locale,
          onSpeechStart: () => {
            heard = true
            clearTimeout(silenceTimer)
            meter.markSpeech()
            setStatus('hearing')
          },
          onInterim: (text) => {
            setTranscript(scanSensitive(text).text)
            if (!detectVoiceCommand(text) && sessionRef.current.current.kind === 'capture') {
              setPatient(previewPatient(sessionRef.current, text))
            }
          },
          onResult: (r) => {
            if (canChime()) playHeardChime()
            finish({ ...r, noisy: r.noisy ?? meter.noisy })
          },
          onEnd: () => {
            if (finished) return
            if (isPtt || heard) return finish({ empty: true })
            if (restarts++ < 40) setTimeout(begin, 150) // browser ended on its own before our silence timer
          },
          onError: (code) => finish({ error: code }),
          onLevel: (v) => meter.set(v),
        })
      }

      if (isPtt) {
        setStatus('waiting')
        ctlRef.current = { finish, pressStart: begin, pressEnd: () => adapter.stop() }
        if (heldRef.current) begin()
      } else {
        begin()
        silenceTimer = setTimeout(() => finish({ silence: true }), SILENCE_MS)
      }
    })

  // ---- the conversation loop ---------------------------------------------------

  const handleOut = (o) => {
    syncSession(o.s)
    setPatient(o.s.patient)
    setExpect(o.expect)
    setTranscript('')
    if (o.finished) {
      if (canChime()) playSavedChime()
      const c = saveCase(
        buildCase({ ...o.finished, source: mockRef.current ? 'demo' : o.finished.source, photo: photoRef.current }),
      )
      setResult(c)
      const extraSay = [optsRef.current.online ? P.savedOnline : P.savedOffline]
      const months = ageInMonths(c.patient)
      if (months != null) {
        const key = patientVaccineKey(c.patient)
        const vax = evaluateVaccines(months, (key && loadVaccines()[key]) || [])
        if (vax.overdue.length > 0) extraSay.push(P.vaccineOverdue)
        else if (vax.due.length > 0) extraSay.push(P.vaccineDue)
      }
      return { ...o, say: [...o.say, ...extraSay] }
    }
    return o
  }

  const converse = async (first, runId) => {
    let o = handleOut(first)
    let silences = 0
    let remember = true
    while (runId === runRef.current) {
      if (!(await speak(o.say, runId, { remember }))) return
      remember = true
      if (o.finished || o.expect === 'none') return endRun(runId)
      if (o.picker) {
        adapterRef.current?.abort()
        meterRef.current.stop()
        setPicker(true)
        setStatus('idle')
        return
      }

      const u = await listenOnce(runId)
      if (runId !== runRef.current || u.cancelled) return

      if (u.replay) {
        o = { ...o, say: lastSayRef.current }
        remember = false
        continue
      }
      if (u.silence) {
        if (++silences > MAX_SILENCE_PROMPTS) {
          setStatus('idle')
          setSay([P.paused])
          return endRun(runId)
        }
        o = { ...o, say: [P.silence] }
        remember = false
        continue
      }
      silences = 0

      if (u.error) {
        const offlineErr = u.error === 'network'
        const denied = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(u.error)
        if (offlineErr || denied) {
          brokenRef.current = true
          sessionRef.current = { ...sessionRef.current, noVoice: true }
          const msg = offlineErr ? P.offline : P.micDenied
          setNotice(offlineErr ? 'offline-stt' : 'mic-denied')
          o = handleOut(sessionRef.current.current.kind === 'capture' ? pickerNow(sessionRef.current, msg) : { s: sessionRef.current, say: [msg], expect: o.expect })
          continue
        }
        u.empty = true
      }

      // Hands-free Hindi & English voice commands ("दोबारा बोलो", "नया मरीज़", "स्क्रीन छुपाओ", "सवाल पूछना है", "आज का काम").
      const cmd = detectVoiceCommand(u.text || '')
      if (cmd === 'replay') {
        o = { ...o, say: lastSayRef.current }
        remember = false
        continue
      }
      if (cmd === 'new_patient') {
        newPatient()
        return
      }
      if (cmd === 'hide_screen' || cmd === 'open_ask') {
        stopAll()
        setPatient(sessionRef.current.patient)
        setTranscript('')
        optsRef.current.onCommand?.(cmd)
        return
      }
      if (cmd === 'briefing') {
        playBriefing()
        return
      }

      setTranscript(scanSensitive(u.text || '').text)
      o = handleOut(step(sessionRef.current, u, { cases: loadCases() }))
    }
  }

  const endRun = (runId) => {
    if (runId !== runRef.current) return
    adapterRef.current?.abort()
    meterRef.current.stop()
    setRunning(false)
    setStatus('idle')
  }

  const stopAll = () => {
    runRef.current++
    ctlRef.current?.finish({ cancelled: true })
    ctlRef.current = null
    adapterRef.current?.abort()
    stopSpeaking()
    meterRef.current.stop()
    pendingTapRef.current = null
    skipRef.current = false
    setRunning(false)
    setBriefingMode(false)
    setStatus('idle')
  }

  // ---- public actions -----------------------------------------------------------

  // `reuse` keeps the current mode (and a scripted demo's remaining lines) when resuming after the picker.
  const prepareRun = async (script, { reuse = false } = {}) => {
    if (reuse && mockRef.current && adapterRef.current) return
    const mock = reuse ? mockRef.current : Boolean(script) || !realSpeechSupported()
    mockRef.current = mock
    setDemoActive(mock)
    if (!mock && !meterRef.current.stream) await meterRef.current.start()
    adapterRef.current = createAdapter({ demo: mock, script })
  }

  const begin = async (script) => {
    stopAll()
    primeTts()
    const runId = runRef.current
    brokenRef.current = false
    setNotice(null)
    setResult(null)
    setPicker(false)
    setTranscript('')
    setPatient(emptyPatient())
    let useScript = script
    if (!useScript && !realSpeechSupported()) {
      useScript = SAMPLES[demoIdx.current++ % SAMPLES.length].script
      setNotice('no-speech-api')
    }
    sessionRef.current = newSession(sessionRef.current.lang)
    await prepareRun(useScript)
    if (runId !== runRef.current) return
    setRunning(true)
    converse(start(sessionRef.current), runId)
  }

  const playSample = (sample) => begin(sample.script)
  const playScript = (script) => begin(script)

  const stop = () => {
    stopAll()
    setSay([P.paused])
  }

  const deliver = (utt) => {
    if (ctlRef.current) ctlRef.current.finish(utt)
    else if (running) {
      pendingTapRef.current = utt
      skipRef.current = true
      stopSpeaking()
    }
  }

  const tapAnswer = (yes) => {
    const text = sessionRef.current.lang === 'en' ? (yes ? 'yes' : 'no') : yes ? 'haan' : 'nahi'
    deliver({ text, alternatives: [{ text, confidence: 1 }], confidence: 1, noisy: false })
  }

  const pressStart = () => {
    if (!running) return begin()
    heldRef.current = true
    if (status === 'speaking') {
      skipRef.current = true
      stopSpeaking()
    }
    ctlRef.current?.pressStart?.()
  }

  const pressEnd = () => {
    heldRef.current = false
    ctlRef.current?.pressEnd?.()
  }

  const replay = async () => {
    primeTts()
    if (running && ctlRef.current) return ctlRef.current.finish({ replay: true })
    if (status === 'speaking') return
    const id = runRef.current
    await speak(lastSayRef.current, id, { remember: false })
    if (id === runRef.current) setStatus('idle')
  }

  const testVoice = async () => {
    stopAll()
    primeTts()
    setSay([P.greeting])
    setStatus('speaking')
    await speakText(P.greeting, { lang: sessionRef.current.lang })
    setStatus('idle')
  }

  // 1-tap voice Morning Briefing ("आज का काम सुनें") + interactive voice follow-up Q&A!
  const playBriefing = async () => {
    stopAll()
    primeTts()
    const id = runRef.current
    const summary = buildTrendSummary(loadCases(), loadVaccines())
    const lines = [P.briefingIntro]
    if (summary.alerts.length > 0) lines.push(P.briefingOutbreak)
    if (summary.overdueChildren > 0) lines.push(P.briefingVaccines)
    if (lines.length === 1) lines.push(P.briefingClear)
    lines.push(P.briefingAskFollowup)

    await prepareRun(null)
    if (id !== runRef.current) return
    setRunning(true)
    setBriefingMode(true)

    let toSpeak = lines
    while (id === runRef.current) {
      if (!(await speak(toSpeak, id, { remember: true }))) return
      const u = await listenOnce(id)
      if (id !== runRef.current || u.cancelled) return
      if (u.silence || u.error) {
        setBriefingMode(false)
        return endRun(id)
      }
      const text = (u.text || '').trim()
      if (!text) continue
      setTranscript(scanSensitive(text).text)

      const cmd = detectVoiceCommand(text)
      if (cmd === 'new_patient') return newPatient()
      if (cmd === 'hide_screen' || cmd === 'open_ask') {
        stopAll()
        optsRef.current.onCommand?.(cmd)
        return
      }
      if (parseYesNo(text) === 'no' || /बस|धन्यवाद|thank|done|stop|band/i.test(text)) {
        await speak([P.briefingDone], id, { remember: false })
        setBriefingMode(false)
        return endRun(id)
      }

      const answer = answerBriefingQuestion(text, loadCases(), loadVaccines())
      toSpeak = [answer, P.briefingAskFollowup]
    }
  }

  const askBriefing = (text) => {
    primeTts()
    deliver({ text, alternatives: [{ text, confidence: 1 }], confidence: 1, noisy: false })
  }

  const openPicker = () => {
    stopAll()
    setNotice(null)
    setPicker(true)
  }

  const closePicker = async () => {
    primeTts()
    setPicker(false)
    if (brokenRef.current) return
    const runId = runRef.current
    await prepareRun(null, { reuse: true })
    setRunning(true)
    converse(backToCapture(sessionRef.current), runId)
  }

  const submitPicker = async (sel) => {
    primeTts()
    setPicker(false)
    const runId = ++runRef.current
    await prepareRun(null, { reuse: true })
    setRunning(true)
    setResult(null)
    converse(fromPicker({ ...sessionRef.current, noVoice: brokenRef.current }, sel), runId)
  }

  const newPatient = () => {
    stopAll()
    brokenRef.current = false
    sessionRef.current = newSession(sessionRef.current.lang)
    setResult(null)
    setPatient(emptyPatient())
    setTranscript('')
    setNotice(null)
    setPicker(false)
    setPhoto(null)
    setDisambiguate(null)
    setSay([P.greeting])
    lastSayRef.current = [P.greeting]
  }

  const setLang = (l) => {
    sessionRef.current = { ...sessionRef.current, lang: l }
    setLangState(l)
  }

  return {
    status,
    running,
    recording: status === 'listening' || status === 'hearing',
    say,
    transcript,
    patient,
    result,
    picker,
    expect,
    lang,
    notice,
    demoActive,
    voice,
    photo,
    setPhoto,
    disambiguate,
    briefingMode,
    testVoice,
    playBriefing,
    askBriefing,
    meter,
    begin: () => begin(),
    stop,
    playSample,
    playScript,
    pressStart,
    pressEnd,
    replay,
    tapAnswer,
    openPicker,
    closePicker,
    submitPicker,
    newPatient,
    setLang,
  }
}
