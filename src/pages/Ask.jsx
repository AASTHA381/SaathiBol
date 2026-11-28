import { useEffect, useRef, useState } from 'react'
import { KeyNotSetError, SUGGESTED_QUESTIONS, askCloud, qaConfigured } from '../lib/cloudQa.js'
import { ENTRIES, answerLocal } from '../lib/knowledge.js'
import { scanSensitive } from '../lib/sensitive.js'
import { WebSpeechAdapter } from '../speech/WebSpeechAdapter.js'
import { cancelSpeech, primeTts, speakText } from '../speech/tts.js'

// Health Q&A. The question comes by voice or one tap, the answer is spoken and
// shown in large type. Answers come from the on-device knowledge base (works
// offline, no key). If a cloud endpoint is configured it is tried first for
// ordinary questions; sensitive questions never leave the phone.
export default function Ask({ lang, setLang }) {
  const [question, setQuestion] = useState('')
  const [state, setState] = useState({ kind: 'idle' }) // idle | listening | loading | answer
  const [result, setResult] = useState(null)
  const [note, setNote] = useState(null)
  const adapter = useRef(null)
  const listeningRef = useRef(false)
  const interimRef = useRef('')
  const t = (hi, en) => (lang === 'en' ? en : hi)

  useEffect(
    () => () => {
      listeningRef.current = false
      adapter.current?.abort()
      cancelSpeech()
    },
    [],
  )

  const speakAnswer = (text) => speakText({ hi: text.hi, en: text.en }, { lang })

  const ask = async (q) => {
    primeTts()
    listeningRef.current = false
    adapter.current?.abort()
    const sens = scanSensitive(q)
    setQuestion(sens.text)
    setNote(null)
    setState({ kind: 'loading' })

    const local = answerLocal(q)
    let res = null

    // Safety guardrails: stigma-safe questions and priority safety overrides
    // (like death reporting) stay 100% on-device and never go to a cloud LLM.
    if (!sens.found && !local.priority && navigator.onLine) {
      try {
        const apiRes = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q, lang }),
        })
        if (apiRes.ok) {
          const data = await apiRes.json()
          if (data.answer && !data.keyNotSet && data.source !== 'local-safety') {
            res = {
              title: { hi: `AI सहायक (${data.source || 'cloud'})`, en: `AI Assistant (${data.source || 'cloud'})` },
              answer: { hi: data.answer, en: data.answer },
              source: 'cloud',
              model: data.model || '',
            }
          }
        }
      } catch {
        /* fall back seamlessly to offline knowledge base */
      }
    }

    if (!res && qaConfigured() && !sens.found && !local.priority) {
      try {
        const text = await askCloud(q, lang)
        if (text) res = { title: { hi: 'क्लाउड जवाब', en: 'Cloud answer' }, answer: { hi: text, en: text }, source: 'cloud' }
      } catch (e) {
        setNote(e instanceof KeyNotSetError ? 'key' : 'cloud-failed')
      }
    }
    res ??= { ...local, source: 'local' }
    setResult(res)
    setState({ kind: 'answer' })
    speakAnswer(res.answer)
  }

  const startListening = (restartsLeft = 3) => {
    if (!listeningRef.current) return
    adapter.current = new WebSpeechAdapter({ endpointMs: 1400 })
    adapter.current.start({
      lang: lang === 'en' ? 'en-IN' : 'hi-IN',
      onInterim: (x) => {
        interimRef.current = x
        setQuestion(scanSensitive(x).text)
      },
      onResult: (r) => {
        listeningRef.current = false
        if (r?.text?.trim()) ask(r.text)
        else setState({ kind: 'idle' })
      },
      onEnd: () => {
        if (!listeningRef.current) return
        // If user already spoke something, answer it; otherwise keep listening briefly if browser ended early.
        if (interimRef.current.trim()) {
          const text = interimRef.current
          interimRef.current = ''
          listeningRef.current = false
          return ask(text)
        }
        if (restartsLeft > 0) {
          setTimeout(() => startListening(restartsLeft - 1), 150)
        } else {
          listeningRef.current = false
          setNote('no-speech')
          setState({ kind: 'idle' })
        }
      },
      onError: (code) => {
        listeningRef.current = false
        setNote(code === 'network' ? 'offline' : code === 'not-allowed' || code === 'service-not-allowed' ? 'denied' : 'nomic')
        setState({ kind: 'idle' })
      },
    })
  }

  const listen = () => {
    primeTts()
    if (state.kind === 'listening') {
      if (interimRef.current.trim()) {
        const text = interimRef.current
        interimRef.current = ''
        listeningRef.current = false
        adapter.current?.abort()
        return ask(text)
      }
      listeningRef.current = false
      adapter.current?.abort()
      setState({ kind: 'idle' })
      return
    }
    if (!WebSpeechAdapter.isSupported()) return setNote('nomic')
    cancelSpeech()
    setNote(null)
    setResult(null)
    setQuestion('')
    interimRef.current = ''
    listeningRef.current = true
    setState({ kind: 'listening' })
    startListening(3)
  }

  const notes = {
    nomic: t('इस ब्राउज़र में आवाज़ नहीं चलेगी। नीचे से विषय चुनिए।', 'Voice is not available here. Pick a topic below.'),
    denied: t('माइक की अनुमति नहीं मिली। ब्राउज़र में माइक अनुमति दें या नीचे से विषय चुनिए।', 'Microphone permission denied. Allow mic access or pick a topic below.'),
    offline: t('इंटरनेट नहीं है, इसलिए आवाज़ पहचान बंद है। नीचे से विषय चुनिए — जवाब ऑफ़लाइन चलते हैं।', 'Offline — voice recognition needs internet. Pick a topic below; all answers work offline.'),
    'no-speech': t('कोई आवाज़ नहीं सुनाई दी। फिर से दबाकर बोलिए।', 'No speech heard. Tap again and speak your question.'),
    'cloud-failed': t('क्लाउड जवाब नहीं मिला, फ़ोन में रखा जवाब दिखा रहे हैं।', 'Cloud answer unavailable, showing the on-device answer.'),
  }

  return (
    <main className="page">
      <h1 className="dash-title">
        स्वास्थ्य सवाल <small>Ask a health question</small>
      </h1>
      <div className="banner info">
        ✅ {t('यह बिना इंटरनेट और बिना किसी कुंजी के चलता है। जवाब फ़ोन में ही रखे हैं।', 'Works offline with no key. Answers are stored on this phone.')}
        {!qaConfigured() && <small> {t('(क्लाउड AI वैकल्पिक है: कुंजी सेट नहीं।)', '(Cloud AI is optional: key not set.)')}</small>}
      </div>

      <section className="card ask">
        <button className={`ask-mic ${state.kind === 'listening' ? 'live' : ''}`} onClick={listen} disabled={state.kind === 'loading'}>
          🎙️ {state.kind === 'listening' ? t('सुन रहा हूँ… बोलिए (रोकने के लिए दबाएँ)', 'Listening… speak now (tap to stop)') : t('बोलकर पूछिए', 'Ask by voice')}
        </button>

        {state.kind === 'listening' && (
          <div className="rec-badge on" role="status">
            <span className="dot" /> {t('माइक चालू है — अपना सवाल बोलिए', 'Mic is live — speak your question')}
          </div>
        )}

        {note && note !== 'key' && <div className="banner warn">{notes[note]}</div>}
        {question && <div className="transcript has">“{question}”</div>}
        {state.kind === 'loading' && <p className="muted">…</p>}

        {state.kind === 'answer' && result && (
          <section className="answer-card" aria-live="polite">
            <div className="answer-title">
              {result.source === 'cloud' ? '☁️' : '📱'} {lang === 'en' ? result.title.en : result.title.hi}
            </div>
            <div className="answer-text">{lang === 'en' ? result.answer.en : result.answer.hi}</div>
            <div className="answer-actions">
              <button onClick={() => { primeTts(); speakAnswer(result.answer) }}>🔊 {t('दोबारा सुनें', 'Replay')}</button>
            </div>
            <div className="demo-line">
              <strong>Demo only, not medical advice</strong>
              <div>{t('ख़तरे के संकेत हों तो तुरंत पीएचसी भेजिए।', 'For any danger sign, send to the PHC at once.')}</div>
            </div>
            <div className="muted tiny">{result.source === 'cloud' ? t('क्लाउड से (सिर्फ़ सवाल का टेक्स्ट भेजा गया)', 'From the cloud (only the question text was sent)') : t('फ़ोन में रखे जवाब से · ऑफ़लाइन चलता है', 'From on-device guidance · works offline')}</div>
          </section>
        )}

        <div className="seg">
          <button className={lang === 'hi' ? 'sel' : ''} onClick={() => setLang('hi')}>हिंदी</button>
          <button className={lang === 'en' ? 'sel' : ''} onClick={() => setLang('en')}>English</button>
        </div>
        <h3 className="muted">{t('या विषय चुनिए', 'Or pick a topic')}</h3>
        <div className="ask-suggest">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button key={q.en} className="pill" onClick={() => ask(lang === 'en' ? q.en : q.hi)}>
              {lang === 'en' ? q.en : q.hi}
            </button>
          ))}
        </div>
        <div className="topic-row">
          {ENTRIES.filter((e) => e.id !== 'private_matters' && e.id !== 'death_reporting').map((e) => (
            <button key={e.id} className="chip topic" onClick={() => ask(e.title.hi)}>
              {lang === 'en' ? e.title.en : e.title.hi}
            </button>
          ))}
          <button className="chip topic" onClick={() => ask('HIV')}>
            🔒 {t('निजी बातें', 'Private matters')}
          </button>
        </div>
      </section>
    </main>
  )
}
