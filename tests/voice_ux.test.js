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

  it('answers morning briefing follow-up questions from live cases, vaccines & offline Q&A', async () => {
    const { answerBriefingQuestion } = await import('../src/lib/analytics.js')
    const { emptyPatient } = await import('../src/lib/engine.js')
    const now = Date.now()
    const cases = [
      { id: 'u1', createdAt: new Date(now - 3600e3).toISOString(), level: 'urgent', patient: { ...emptyPatient(), name: 'Sunita Devi', village: 'Biswan', age: 28, pregnant: true, symptoms: ['fever'] } },
      { id: 'c1', createdAt: new Date(now - 3600e3).toISOString(), level: 'phc', patient: { ...emptyPatient(), name: 'Geeta', village: 'Biswan', age: 4, symptoms: ['diarrhea', 'vomiting'] } },
      { id: 'c2', createdAt: new Date(now - 7200e3).toISOString(), level: 'home', patient: { ...emptyPatient(), name: 'Raju', village: 'Biswan', age: 30, symptoms: ['diarrhea'] } },
      { id: 'c3', createdAt: new Date(now - 9000e3).toISOString(), level: 'home', patient: { ...emptyPatient(), name: 'Pinky', village: 'Biswan', age: 7, symptoms: ['diarrhea'] } },
    ]
    expect(answerBriefingQuestion('किस बच्चे के टीके बाकी हैं?', cases, {}, now).hi).toContain('Geeta')
    expect(answerBriefingQuestion('किन बच्चों के तक बाकी है नाम बताना', cases, {}, now).hi).toContain('Geeta')
    expect(answerBriefingQuestion('अर्जेंट केस कौन से हैं?', cases, {}, now).hi).toContain('Sunita Devi')
    expect(answerBriefingQuestion('बिसवां में कौन कौन बीमार है?', cases, {}, now).hi).toContain('Biswan')
    expect(answerBriefingQuestion('ओआरएस कैसे बनाएँ?', cases, {}, now).hi).toContain('ओआरएस')
  })
})
