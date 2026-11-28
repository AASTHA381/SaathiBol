import { LEVEL, mk, reasonPhrase } from './phrases.js'
import { PROTOCOLS } from './protocols.js'

export const LEVEL_ORDER = { urgent: 0, phc: 1, home: 2 }

const DEFAULT_PROTOCOL = {
  protocol: mk('सामान्य देखभाल', 'Saamanya dekhbhaal', 'Routine Home Care'),
  source: 'NHM ASHA Module (Demo)',
}

// Demo-only, rule-based triage. No AI diagnosis.
// Evaluates WHO-IMNCI & NHM protocols in priority order (Urgent -> PHC -> Home).
export function triage(p) {
  const has = (id) => p.symptoms.includes(id)
  const fever = has('fever')
  const child = p.age != null && p.age < 5
  const longFever = fever && p.durationDays != null && p.durationDays >= 3
  const ctx = { has, fever, child, longFever }

  let level = 'home'
  let rule = 'none'
  let triggers = []
  let protocol = DEFAULT_PROTOCOL.protocol
  let source = DEFAULT_PROTOCOL.source

  for (const proto of PROTOCOLS) {
    const hits = proto.match(p, ctx)
    if (hits) {
      level = proto.level
      rule = proto.id
      triggers = hits
      protocol = proto.protocol
      source = proto.source
      break
    }
  }

  return {
    level,
    rule,
    triggers,
    protocol,
    source,
    reason: reasonPhrase(rule, triggers, p),
    label: LEVEL[level].label,
    action: LEVEL[level].action,
    say: LEVEL[level].say,
  }
}
