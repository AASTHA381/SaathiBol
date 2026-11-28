import { mk } from './phrases.js'

// Rule-based clinical triage protocols (WHO-IMNCI & NHM ASHA reference).
// Demo only, not medical advice — no AI diagnosis. Evaluated top-to-bottom;
// the highest-urgency matching protocol wins.
export const PROTOCOLS = [
  {
    id: 'pregnant_danger',
    level: 'urgent',
    protocol: mk('गर्भावस्था ख़तरे के संकेत', 'Garbhavastha khatre ke sanket', 'Pregnancy Danger Signs'),
    source: 'NHM Maternal Health / WHO ANC',
    match: (p, { has }) => {
      if (p.pregnant !== true) return null
      const hits = ['fever', 'abdominal', 'bleeding', 'swelling', 'fits'].filter(has)
      return hits.length ? hits : null
    },
  },
  {
    id: 'newborn_danger',
    level: 'urgent',
    protocol: mk('नवजात ख़तरे के संकेत', 'Navjaat khatre ke sanket', 'Young Infant Danger Signs'),
    source: 'WHO-IMNCI (< 2 months)',
    match: (p, { has }) => {
      if (!(p.age === 0 && p.ageMonths != null && p.ageMonths < 2)) return null
      const hits = ['fever', 'breathing', 'chest_indrawing', 'jaundice', 'unable_to_drink', 'lethargy', 'fits'].filter(has)
      return hits.length ? hits : null
    },
  },
  {
    id: 'child_danger',
    level: 'urgent',
    protocol: mk('बच्चे में ख़तरे के संकेत', 'Bachche mein khatre ke sanket', 'Child General Danger Signs'),
    source: 'WHO-IMNCI (< 5 years)',
    match: (p, { has, child }) => {
      if (!child) return null
      const hits = ['fits', 'lethargy', 'unable_to_drink', 'chest_indrawing'].filter(has)
      return hits.length ? hits : null
    },
  },
  {
    id: 'child_fever',
    level: 'urgent',
    protocol: mk('बच्चे को 3+ दिन बुखार', 'Bachche ko 3+ din bukhaar', 'Child Persistent Fever'),
    source: 'WHO-IMNCI Fever',
    match: (p, { child, longFever }) => (child && longFever ? ['fever'] : null),
  },
  {
    id: 'child_breathing',
    level: 'urgent',
    protocol: mk('बच्चे को निमोनिया संकेत', 'Bachche ko pneumonia sanket', 'Child Pneumonia / Fast Breathing'),
    source: 'WHO-IMNCI Pneumonia',
    match: (p, { has, child }) => (child && has('breathing') ? ['breathing'] : null),
  },
  {
    id: 'adult_danger',
    level: 'urgent',
    protocol: mk('गंभीर आपातकालीन संकेत', 'Gambhir aapatkalin sanket', 'General Emergency Signs'),
    source: 'NHM ASHA Module',
    match: (p, { has }) => {
      const hits = ['fits', 'lethargy'].filter(has)
      return hits.length ? hits : null
    },
  },
  {
    id: 'child_dehydration',
    level: 'phc',
    protocol: mk('बच्चे में दस्त व निर्जलीकरण जाँच', 'Bachche mein dast jaanch', 'Child Diarrhoea Assessment'),
    source: 'WHO-IMNCI Diarrhoea',
    match: (p, { has, child }) => (child && has('diarrhea') && has('vomiting') ? ['diarrhea', 'vomiting'] : null),
  },
  {
    id: 'malaria_suspect',
    level: 'phc',
    protocol: mk('मलेरिया जाँच', 'Malaria jaanch', 'Malaria Screening'),
    source: 'NVBDCP / NHM Malaria',
    match: (p, { has }) => (has('fever') && has('chills') ? ['fever', 'chills'] : null),
  },
  {
    id: 'fever_3d',
    level: 'phc',
    protocol: mk('लगातार बुखार', 'Lagataar bukhaar', 'Persistent Fever (3+ days)'),
    source: 'NHM ASHA Module',
    match: (p, { longFever }) => (longFever ? ['fever'] : null),
  },
  {
    id: 'severe_anemia',
    level: 'phc',
    protocol: mk('खून की कमी (एनीमिया)', 'Khoon ki kami', 'Anaemia Screening'),
    source: 'Anemia Mukt Bharat / NHM',
    match: (p, { has }) => {
      if (!has('pallor')) return null
      const extra = ['weakness', 'dizziness', 'breathing', 'swelling'].filter(has)
      return extra.length ? ['pallor', ...extra] : ['pallor']
    },
  },
  {
    id: 'jaundice_check',
    level: 'phc',
    protocol: mk('पीलिया जाँच', 'Peeliya jaanch', 'Jaundice Evaluation'),
    source: 'WHO-IMNCI / NHM',
    match: (p, { has }) => (has('jaundice') ? ['jaundice'] : null),
  },
  {
    id: 'uti_suspect',
    level: 'phc',
    protocol: mk('पेशाब में संक्रमण जाँच', 'Peshab mein sankraman jaanch', 'UTI Screening'),
    source: 'NHM Primary Care',
    match: (p, { has }) => (has('painful_urination') ? ['painful_urination', ...['fever', 'abdominal'].filter(has)] : null),
  },
  {
    id: 'tb_screen',
    level: 'phc',
    protocol: mk('लंबे समय से खांसी जाँच', 'Lambi khaansi jaanch', 'Prolonged Cough Screening'),
    source: 'NTEP / NHM',
    match: (p, { has }) => {
      if (has('cough') && ((p.durationDays != null && p.durationDays >= 14) || has('night_sweats'))) {
        return ['cough', ...(has('night_sweats') ? ['night_sweats'] : [])]
      }
      return null
    },
  },
]
