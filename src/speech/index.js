import { MockAdapter } from './MockAdapter.js'
import { WebSpeechAdapter } from './WebSpeechAdapter.js'

// The one place that decides which speech-to-text engine is used. To plug in a
// different engine, add a class that follows the contract documented in
// WebSpeechAdapter.js and return it here.
export function createAdapter({ demo, script }) {
  return demo ? new MockAdapter(script) : new WebSpeechAdapter()
}

export const realSpeechSupported = () => WebSpeechAdapter.isSupported()
