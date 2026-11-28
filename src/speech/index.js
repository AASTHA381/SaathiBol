import { MockAdapter } from './MockAdapter.js'
import { WebSpeechAdapter } from './WebSpeechAdapter.js'
import { WisprFlowAdapter } from './WisprFlowAdapter.js'

// The one place that decides which speech-to-text engine is used. To plug in a
// different engine, add a class that follows the contract documented in
// WebSpeechAdapter.js and return it here.
export function createAdapter({ demo, script, provider = 'web-speech' } = {}) {
  if (demo) return new MockAdapter(script)
  if (provider === 'wispr-flow' && WisprFlowAdapter.isSupported()) return new WisprFlowAdapter()
  return new WebSpeechAdapter()
}

export const realSpeechSupported = () => WebSpeechAdapter.isSupported() || WisprFlowAdapter.isSupported()
