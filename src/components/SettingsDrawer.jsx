// Clean bottom-sheet settings drawer so the Visit screen stays calm and 100% voice-first.
export default function SettingsDrawer({ open, onClose, settings, setSettings, lang, setLang, voice, onTestVoice }) {
  if (!open) return null
  const t = (hi, en) => (lang === 'en' ? en : hi)

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="Settings" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="picker-inner settings-sheet">
        <div className="sheet-handle" aria-hidden />
        <div className="timeline-head">
          <div>
            <h2>⚙️ {t('सेटिंग्स', 'Settings')}</h2>
            <div className="muted tiny">{t('अपनी सुविधा के अनुसार चुनें', 'Adjust voice & privacy options')}</div>
          </div>
          <button className="timeline-close" onClick={onClose} aria-label="Close settings">✕</button>
        </div>

        <div className="control">
          <span>🎙️ {t('बात करने का तरीका', 'Button mode')} <small>{t('टैप या दबाकर बोलें', 'Tap or Hold to talk')}</small></span>
          <div className="seg">
            <button className={!settings.ptt ? 'sel' : ''} onClick={() => setSettings({ ptt: false })}>Tap</button>
            <button className={settings.ptt ? 'sel' : ''} onClick={() => setSettings({ ptt: true })}>Hold</button>
          </div>
        </div>

        <div className="control">
          <span>🌐 {t('भाषा', 'Reply language')} <small>{t('हिंदी या English', 'Hindi or English')}</small></span>
          <div className="seg">
            <button className={lang === 'hi' ? 'sel' : ''} onClick={() => setLang('hi')}>हिंदी</button>
            <button className={lang === 'en' ? 'sel' : ''} onClick={() => setLang('en')}>English</button>
          </div>
        </div>

        <div className="control">
          <span>🎧 {t('प्राइवेट मोड', 'Private mode')} <small>{t('सिर्फ़ हेडफ़ोन में आवाज़', 'Headphones only')}</small></span>
          <button
            className={`switch ${settings.privateMode ? 'on' : ''}`}
            role="switch"
            aria-checked={settings.privateMode}
            onClick={() => setSettings({ privateMode: !settings.privateMode })}
          >
            <span />
          </button>
        </div>

        <button className="test-voice" onClick={onTestVoice} disabled={voice.mode === 'none'}>
          🔊 {t('आवाज़ जाँचें', 'Test voice')}
          <small>{voice.mode === 'fallback' ? t('· अंग्रेज़ी आवाज़', '· English voice') : voice.voiceName ? `· ${voice.voiceName}` : ''}</small>
        </button>

        <div className="voice-cmds-hint">
          <strong>🗣️ {t('बोलकर भी चलाएँ:', 'Voice shortcuts:')}</strong>
          <span>“दोबारा बोलो” · “नया मरीज़” · “स्क्रीन छुपाओ” · “सवाल पूछना है”</span>
        </div>

        <p className="muted tiny">
          🔒 {t('आवाज़ कभी सेव नहीं होती। सिर्फ़ विज़िट का टेक्स्ट इस फ़ोन में रखा जाता है।', 'Audio is never stored. Only the text of the visit is kept on this phone.')}
        </p>

        <button className="primary-big" onClick={onClose}>
          {t('हो गया ✓', 'Done ✓')}
        </button>
      </div>
    </div>
  )
}
