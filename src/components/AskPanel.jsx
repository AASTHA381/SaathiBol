import { useEffect, useRef, useState } from 'react'
import { KeyNotSetError, OfflineError, SUGGESTED_QUESTIONS, askCloud, qaConfigured } from '../lib/cloudQa.js'
import { WebSpeechAdapter } from '../speech/WebSpeechAdapter.js'

// Cloud health Q&A. Question by voice (or one tap on a suggestion), answer on
// screen. It never blocks the app: without a key it only shows a notice.
export default function AskPanel({ lang, busy }) {
  const [question, setQuestion] = useState('')
  const [state, setState] = useState({ kind: 'idle' }) // idle | listening | loading | answer | error
  const adapter = useRef(null)
  const t = (hi, en) => (lang === 'en' ? en : hi)

  useEffect(() => () => adapter.current?.abort(), [])

  const ask = async (q) => {
    setQuestion(q)
    setState({ kind: 'loading' })
    try {
      setState({ kind: 'answer', text: await askCloud(q, lang) })
    } catch (e) {
      setState({ kind: 'error', error: e instanceof KeyNotSetError ? 'key' : e instanceof OfflineError ? 'offline' : 'failed' })
    }
  }

  const listen = () => {
    if (state.kind === 'listening') return adapter.current?.stop()
    if (!WebSpeechAdapter.isSupported()) return setState({ kind: 'error', error: 'nomic' })
    adapter.current = new WebSpeechAdapter()
    setState({ kind: 'listening' })
    adapter.current.start({
      lang: lang === 'en' ? 'en-IN' : 'hi-IN',
      onInterim: setQuestion,
      onResult: (r) => ask(r.text),
      onEnd: () => setState({ kind: 'idle' }),
      onError: () => setState({ kind: 'error', error: 'nomic' }),
    })
  }

  const messages = {
    key: t('क्लाउड AI की कुंजी (key) सेट नहीं है। बाक़ी ऐप बिना इसके चलता है।', 'Cloud AI key not set. The rest of the app works without it.'),
    offline: t('इंटरनेट नहीं है। जवाब के लिए नेटवर्क चाहिए।', 'No internet. Answers need a network connection.'),
    failed: t('जवाब नहीं मिला। फिर कोशिश कीजिए।', 'Could not get an answer. Please try again.'),
    nomic: t('इस ब्राउज़र में आवाज़ नहीं चलेगी। नीचे से सवाल चुनिए।', 'Voice is not available here. Pick a question below.'),
  }

  return (
    <details className="card ask">
      <summary>
        💬 स्वास्थ्य सवाल पूछें <small>Ask a health question (cloud)</small>
      </summary>
      {!qaConfigured() && <div className="banner warn ask-key">🔑 {messages.key}</div>}
      <button className={`ask-mic ${state.kind === 'listening' ? 'live' : ''}`} onClick={listen} disabled={busy || state.kind === 'loading'}>
        🎙️ {state.kind === 'listening' ? t('सुन रहा हूँ… रोकने के लिए दबाइए', 'Listening… tap to stop') : t('बोलकर पूछिए', 'Ask by voice')}
      </button>
      <div className="ask-suggest">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button key={q.en} className="pill" onClick={() => ask(lang === 'en' ? q.en : q.hi)} disabled={busy || state.kind === 'loading'}>
            {lang === 'en' ? q.en : q.hi}
          </button>
        ))}
      </div>
      {question && <div className="transcript has">“{question}”</div>}
      {state.kind === 'loading' && <p className="muted">…</p>}
      {state.kind === 'answer' && <div className="ask-answer">{state.text || '—'}</div>}
      {state.kind === 'error' && state.error !== 'key' && <div className="banner warn">{messages[state.error]}</div>}
      <p className="muted tiny">{t('डेमो है, चिकित्सा सलाह नहीं। सवाल का टेक्स्ट ही भेजा जाता है, आवाज़ नहीं।', 'Demo only, not medical advice. Only the question text is sent, never audio.')}</p>
    </details>
  )
}
