import { useState } from 'react'
import DisambiguateCard from '../components/DisambiguateCard.jsx'
import PatientCard from '../components/PatientCard.jsx'
import PhotoCapture from '../components/PhotoCapture.jsx'
import ResultCard from '../components/ResultCard.jsx'
import ReturningCard from '../components/ReturningCard.jsx'
import ScreenShield from '../components/ScreenShield.jsx'
import SettingsDrawer from '../components/SettingsDrawer.jsx'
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
  'mic-denied': ['माइक की अनुमति नहीं मिली। आइकन से चुनिए।', 'Microphone not allowed. Please tap the icons below.'],
  'no-speech-api': ['इस ब्राउज़र में आवाज़ पहचान नहीं है — Chrome (Android) में खोलिए या आइकन चुनिए।', 'This browser has no speech recognition. Open in Chrome or tap icons.'],
}

export default function Visit({
  settings,
  setSettings,
  settingsOpen = false,
  setSettingsOpen = () => {},
  headphones,
  online,
  cases,
  vaccines = {},
  goAsk = () => {},
}) {
  const [shieldOn, setShieldOn] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)

  const saathi = useSaathi({
    ptt: settings.ptt,
    privateMode: settings.privateMode || shieldOn,
    headphonesOk: headphones.ok,
    online,
    onCommand: (cmd) => {
      if (cmd === 'hide_screen') setShieldOn(true)
      else if (cmd === 'open_ask') goAsk()
    },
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
    <main className="page visit-hero">
      {!running && !resultCase && (
        <button className="briefing-pill" onClick={saathi.playBriefing}>
          <span>☀️ {t('आज का काम सुनें', 'Hear today’s briefing')}</span>
          <small>{t('बोलकर सुनें ›', 'Voice brief ›')}</small>
        </button>
      )}

      {saathi.notice && (
        <div className="banner warn">
          {NOTICES[saathi.notice][lang === 'en' ? 1 : 0]}
        </div>
      )}
      {saathi.voice.mode === 'fallback' && (
        <div className="banner info">
          {t(
            'इस फ़ोन में हिंदी आवाज़ नहीं है, इसलिए रोमन हिंदी अंग्रेज़ी आवाज़ में सुना रहे हैं।',
            'No Hindi voice on this device; reading Roman Hindi with an English voice.',
          )}
        </div>
      )}
      {saathi.voice.mode === 'none' && (
        <div className="banner warn">{t('इस ब्राउज़र में बोलने की सुविधा नहीं है। जवाब स्क्रीन पर पढ़िए।', 'This browser cannot speak. Read the replies on screen.')}</div>
      )}
      {saathi.voice.blocked && (
        <div className="banner warn">
          🔇 {t('आवाज़ नहीं आ रही? फ़ोन का वॉल्यूम बढ़ाइए, फिर टेस्ट दबाइए।', 'Not hearing anything? Turn volume up, then tap Test.')}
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
        <ResultCard c={resultCase} lang={lang} online={online} onReplay={saathi.replay} onNew={saathi.newPatient} />
      )}

      <ReplyBox say={saathi.say} lang={lang} onReplay={saathi.replay} canReplay={status !== 'speaking'} />

      {saathi.briefingMode && (
        <div className="briefing-followups" aria-label="Briefing follow-up questions">
          <div className="muted tiny">💬 {t('बोलकर पूछें या नीचे छूकर पूछें:', 'Ask by voice or tap a follow-up:')}</div>
          <div className="topic-row">
            <button className="chip topic" onClick={() => saathi.askBriefing(t('किस बच्चे के टीके बाकी हैं?', 'Which child has overdue vaccines?'))}>
              💉 {t('किसके टीके बाकी हैं?', 'Overdue vaccines?')}
            </button>
            <button className="chip topic" onClick={() => saathi.askBriefing(t('अर्जेंट केस कौन से हैं?', 'Which cases are urgent?'))}>
              🚨 {t('अर्जेंट केस?', 'Urgent cases?')}
            </button>
            <button className="chip topic" onClick={() => saathi.askBriefing(t('बिसवां में कौन कौन बीमार है?', 'Who is sick in Biswan?'))}>
              📍 {t('बिसवां के केस?', 'Biswan cases?')}
            </button>
            <button className="chip topic" onClick={() => saathi.askBriefing(t('ओआरएस कैसे बनाएँ?', 'How to make ORS?'))}>
              💧 {t('ओआरएस कैसे बनाएँ?', 'How to make ORS?')}
            </button>
            <button className="chip soft" onClick={() => saathi.askBriefing('नहीं')}>
              ✕ {t('बस हो गया', 'Done')}
            </button>
          </div>
        </div>
      )}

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

      {/* Clean 4-button Voice-First Quick Dock (Option A + B mix) */}
      <div className="quick-dock" role="toolbar" aria-label="Quick actions">
        <button className="dock-btn" onClick={() => setShieldOn(true)}>
          <span>👁️</span>
          <small>{t('छुपाएं', 'Hide')}</small>
        </button>
        <button
          className={`dock-btn ${photoOpen || saathi.photo ? 'sel' : ''}`}
          disabled={Boolean(saathi.patient.private) || Boolean(resultCase)}
          onClick={() => setPhotoOpen(!photoOpen)}
        >
          <span>📷</span>
          <small>{saathi.photo ? t('फ़ोटो ✓', 'Photo ✓') : t('फ़ोटो', 'Photo')}</small>
        </button>
        <button className="dock-btn" onClick={saathi.openPicker}>
          <span>🖐️</span>
          <small>{t('आइकन', 'Icons')}</small>
        </button>
        <button className="dock-btn" onClick={() => setSettingsOpen(true)}>
          <span>⚙️</span>
          <small>{t('सेटिंग्स', 'More')}</small>
        </button>
      </div>

      {photoOpen && !resultCase && (
        <PhotoCapture photo={saathi.photo} onChange={saathi.setPhoto} lang={lang} disabled={Boolean(saathi.patient.private)} />
      )}

      {prior.length > 0 && !resultCase && <ReturningCard visits={prior} lang={lang} vaccines={vaccines} />}

      <PatientCard patient={saathi.patient} lang={lang} privateMode={settings.privateMode} live={Boolean(live)} />

      <VaccineCard
        patient={saathi.patient}
        lang={lang}
        administered={(patientVaccineKey(saathi.patient) && vaccines[patientVaccineKey(saathi.patient)]) || []}
        onToggle={toggleVaccine}
      />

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

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        setSettings={setSettings}
        lang={lang}
        setLang={saathi.setLang}
        voice={saathi.voice}
        onTestVoice={saathi.testVoice}
      />

      {shieldOn && <ScreenShield lang={lang} onClose={() => setShieldOn(false)} />}
    </main>
  )
}
