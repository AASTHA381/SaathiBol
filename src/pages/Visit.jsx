import { useState } from 'react'
import DisambiguateCard from '../components/DisambiguateCard.jsx'
import PatientCard from '../components/PatientCard.jsx'
import PhotoCapture from '../components/PhotoCapture.jsx'
import ResultCard from '../components/ResultCard.jsx'
import ReturningCard from '../components/ReturningCard.jsx'
import ScreenShield from '../components/ScreenShield.jsx'
import SymptomPicker from '../components/SymptomPicker.jsx'
import VaccineCard from '../components/VaccineCard.jsx'
import { LevelMeter, MicButton, RecordingBadge, ReplyBox } from '../components/Voice.jsx'
import { useSaathi } from '../hooks/useSaathi.js'
import { findPriorVisits } from '../lib/patients.js'
import { P, pick } from '../lib/phrases.js'
import { toggleVaccine } from '../lib/storage.js'
import { patientVaccineKey } from '../lib/vaccines.js'

const NOTICES = {
  'offline-stt': ['इंटरनेट नहीं है, इसलिए आवाज़ पहचान बंद है। आइकन से चुनिए।', 'No internet, so speech recognition is off. Use the icons — rules and saved cases still work offline.'],
  'mic-denied': ['माइक की अनुमति नहीं मिली। आइकन से चुनिए या डेमो चलाइए।', 'Microphone not allowed. Use the icons or play the demo.'],
  'no-speech-api': ['इस ब्राउज़र में आवाज़ पहचान नहीं है — डेमो चल रहा है। Chrome (Android) में खोलिए।', 'This browser has no speech recognition, so a demo is playing. Open in Chrome on Android.'],
}

export default function Visit({ settings, setSettings, headphones, online, cases, vaccines = {}, goDashboard }) {
  const [shieldOn, setShieldOn] = useState(false)
  const saathi = useSaathi({
    ptt: settings.ptt,
    privateMode: settings.privateMode || shieldOn,
    headphonesOk: headphones.ok,
    online,
  })
  const { lang, status, running } = saathi
  const t = (hi, en) => (lang === 'en' ? en : hi)

  const prior = findPriorVisits(cases, saathi.patient, { excludeId: saathi.result?.id })
  const villages = [...new Set(cases.map((c) => c.patient.village).filter(Boolean))].slice(0, 6)
  const pickerReason = saathi.notice === 'offline-stt' ? pick(P.offline, lang) : null

  const resultCase = saathi.result && (cases.find((c) => c.id === saathi.result.id) || saathi.result)
  const showYesNo = running && saathi.expect === 'yesno' && !saathi.picker
  const live = running && saathi.patient && (saathi.patient.name || saathi.patient.symptoms.length > 0 || saathi.patient.age != null)
  const privateBlocked = settings.privateMode && !headphones.ok

  return (
    <main className="page">
      {saathi.notice && (
        <div className="banner warn">
          {NOTICES[saathi.notice][lang === 'en' ? 1 : 0]}
        </div>
      )}
      {saathi.voice.mode === 'fallback' && (
        <div className="banner info">
          {t(
            'इस फ़ोन में हिंदी आवाज़ नहीं है, इसलिए रोमन हिंदी अंग्रेज़ी आवाज़ में सुना रहे हैं। बेहतर आवाज़ के लिए फ़ोन की सेटिंग में हिंदी वॉइस डाउनलोड कीजिए।',
            'No Hindi voice on this device, so replies are read in Roman Hindi by an English voice. Install a Hindi voice in the device settings for better speech.',
          )}
        </div>
      )}
      {saathi.voice.mode === 'none' && (
        <div className="banner warn">{t('इस ब्राउज़र में बोलने की सुविधा नहीं है। जवाब स्क्रीन पर पढ़िए।', 'This browser cannot speak. Read the replies on screen.')}</div>
      )}
      {saathi.voice.blocked && (
        <div className="banner warn">
          🔇 {t('आवाज़ नहीं आ रही? फ़ोन का वॉल्यूम बढ़ाइए, साइलेंट स्विच बंद कीजिए, फिर टेस्ट दबाइए।', 'Not hearing anything? Turn the volume up, switch off silent mode, then tap Test.')}
          <button onClick={saathi.testVoice}>🔊 {t('आवाज़ जाँचें', 'Test voice')}</button>
        </div>
      )}
      {privateBlocked && (
        <div className="banner private">
          🎧 {t('प्राइवेट मोड: हेडफ़ोन लगाइए। तब तक जवाब सिर्फ़ स्क्रीन पर दिखेंगे।', 'Private mode: connect headphones. Until then replies show on screen only.')}
          <button onClick={headphones.confirm}>{t('हेडफ़ोन लगा लिए ✓', 'Headphones connected ✓')}</button>
        </div>
      )}

      {resultCase && (
        <ResultCard c={resultCase} lang={lang} online={online} onReplay={saathi.replay} onNew={saathi.newPatient} onDashboard={goDashboard} />
      )}

      <ReplyBox say={saathi.say} lang={lang} onReplay={saathi.replay} canReplay={status !== 'speaking'} />

      {!resultCase && (
        <>
          <MicButton
            status={status}
            running={running}
            ptt={settings.ptt}
            lang={lang}
            onToggle={() => (running ? saathi.stop() : saathi.begin())}
            onPressStart={saathi.pressStart}
            onPressEnd={saathi.pressEnd}
          />
          <LevelMeter meter={saathi.meter} active={saathi.recording} />
          <RecordingBadge on={saathi.recording} />
          <div className={`transcript ${saathi.transcript ? 'has' : ''}`} aria-live="polite">
            {saathi.transcript ? <>“{saathi.transcript}”</> : <span>{running ? '…' : t('आपकी बात यहाँ दिखेगी', 'What you say will appear here')}</span>}
          </div>
          {saathi.disambiguate ? (
            <DisambiguateCard info={saathi.disambiguate} lang={lang} onAnswer={saathi.tapAnswer} />
          ) : (
            showYesNo && (
              <div className="yesno">
                <button className="yes" onClick={() => saathi.tapAnswer(true)}>{t('हाँ', 'Yes')}</button>
                <button className="no" onClick={() => saathi.tapAnswer(false)}>{t('नहीं', 'No')}</button>
              </div>
            )
          )}
        </>
      )}

      {prior.length > 0 && !resultCase && <ReturningCard visits={prior} lang={lang} vaccines={vaccines} />}

      <PatientCard patient={saathi.patient} lang={lang} privateMode={settings.privateMode} live={Boolean(live)} />

      <VaccineCard
        patient={saathi.patient}
        lang={lang}
        administered={(patientVaccineKey(saathi.patient) && vaccines[patientVaccineKey(saathi.patient)]) || []}
        onToggle={toggleVaccine}
      />

      {!resultCase && (
        <PhotoCapture photo={saathi.photo} onChange={saathi.setPhoto} lang={lang} disabled={Boolean(saathi.patient.private)} />
      )}

      <section className="card controls">
        <div className="control">
          <span>बटन <small>Button</small></span>
          <div className="seg">
            <button className={!settings.ptt ? 'sel' : ''} onClick={() => setSettings({ ptt: false })}>Tap</button>
            <button className={settings.ptt ? 'sel' : ''} onClick={() => setSettings({ ptt: true })}>Hold to talk</button>
          </div>
        </div>
        <div className="control">
          <span>भाषा <small>Reply language</small></span>
          <div className="seg">
            <button className={lang === 'hi' ? 'sel' : ''} onClick={() => saathi.setLang('hi')}>हिंदी</button>
            <button className={lang === 'en' ? 'sel' : ''} onClick={() => saathi.setLang('en')}>English</button>
          </div>
        </div>
        <div className="control">
          <span>🎧 प्राइवेट मोड <small>Headphones only</small></span>
          <button className={`switch ${settings.privateMode ? 'on' : ''}`} role="switch" aria-checked={settings.privateMode} onClick={() => setSettings({ privateMode: !settings.privateMode })}>
            <span />
          </button>
        </div>
        <button className="shield-open" onClick={() => setShieldOn(true)}>
          👁️ {t('सुरक्षित स्क्रीन (पास कोई हो तो छिपाएँ)', 'Hide screen (family nearby)')}
        </button>
        <button className="test-voice" onClick={saathi.testVoice} disabled={saathi.voice.mode === 'none'}>
          🔊 {t('आवाज़ जाँचें', 'Test voice')}
          <small>{saathi.voice.mode === 'fallback' ? t('· अंग्रेज़ी आवाज़', '· English voice') : saathi.voice.voiceName ? `· ${saathi.voice.voiceName}` : ''}</small>
        </button>
        <button className="picker-open" onClick={saathi.openPicker}>
          🖐️ {t('आइकन छूकर चुनिए', 'Tap icons instead of speaking')}
        </button>
        <p className="muted tiny">
          🔒 {t('आवाज़ कभी सेव नहीं होती। सिर्फ़ विज़िट का टेक्स्ट इस फ़ोन में रखा जाता है।', 'Audio is never stored. Only the text of the visit is kept on this phone.')}
        </p>
      </section>

      {saathi.picker && (
        <SymptomPicker
          lang={lang}
          villages={villages}
          reason={pickerReason}
          canVoice={saathi.notice !== 'offline-stt' && saathi.notice !== 'mic-denied'}
          onCancel={saathi.closePicker}
          onSubmit={saathi.submitPicker}
        />
      )}
      {shieldOn && <ScreenShield lang={lang} onClose={() => setShieldOn(false)} />}
    </main>
  )
}
