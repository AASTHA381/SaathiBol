import { describe, expect, it } from 'vitest'
import { LEVEL, P } from '../src/lib/phrases.js'
import { detectVoiceCommand } from '../src/lib/text.js'

describe('voice-first UX: commands & warm Didi phrases', () => {
  it.each([
    ['दोबारा बोलो', 'replay'],
    ['phir se sunao', 'replay'],
    ['repeat', 'replay'],
    ['नया मरीज़', 'new_patient'],
    ['new patient', 'new_patient'],
    ['स्क्रीन छुपाओ', 'hide_screen'],
    ['hide screen', 'hide_screen'],
    ['सवाल पूछना है', 'open_ask'],
    ['ask a question', 'open_ask'],
    ['आज का काम', 'briefing'],
    ['morning briefing', 'briefing'],
  ])('recognizes voice command %s -> %s', (text, cmd) => {
    expect(detectVoiceCommand(text)).toBe(cmd)
  })

  it('does not misfire on normal patient speech', () => {
    expect(detectVoiceCommand('Sunita Devi, Biswan gaon, 28 saal, bukhaar')).toBeNull()
    expect(detectVoiceCommand('गीता रामपुर गांव')).toBeNull()
  })

  it('uses warm Didi wording in Hindi greeting, urgent triage, and save confirmations', () => {
    expect(P.greeting.hi).toContain('दीदी')
    expect(LEVEL.urgent.say[0].hi).toContain('दीदी')
    expect(P.savedOnline.hi).toContain('दीदी')
    expect(P.briefingIntro.hi).toContain('दीदी')
  })
})
