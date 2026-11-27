import { LEVEL, reasonPhrase } from './phrases.js'

export const LEVEL_ORDER = { urgent: 0, phc: 1, home: 2 }

// Demo-only, rule-based triage. No AI diagnosis.
//  1. pregnant + (fever | abdominal pain | bleeding)         -> urgent
//  2. child < 5 + (fever for 3+ days | breathing difficulty) -> urgent
//  3. fever for 3+ days (anyone not covered above)           -> PHC visit
//  4. otherwise                                              -> home care
// Rule 3 is applied to every age from 5 up (not only adults) so an older
// child with a long fever is not sent to home care.
export function triage(p) {
  const has = (id) => p.symptoms.includes(id)
  const fever = has('fever')
  const child = p.age != null && p.age < 5
  const longFever = fever && p.durationDays != null && p.durationDays >= 3

  let level = 'home'
  let rule = 'none'
  let triggers = []

  const pregTriggers = ['fever', 'abdominal', 'bleeding'].filter(has)
  if (p.pregnant === true && pregTriggers.length) {
    level = 'urgent'
    rule = 'pregnant_danger'
    triggers = pregTriggers
  } else if (child && longFever) {
    level = 'urgent'
    rule = 'child_fever'
    triggers = ['fever']
  } else if (child && has('breathing')) {
    level = 'urgent'
    rule = 'child_breathing'
    triggers = ['breathing']
  } else if (longFever) {
    level = 'phc'
    rule = 'fever_3d'
    triggers = ['fever']
  }

  return {
    level,
    rule,
    triggers,
    reason: reasonPhrase(rule, triggers, p),
    label: LEVEL[level].label,
    action: LEVEL[level].action,
    say: LEVEL[level].say,
  }
}
