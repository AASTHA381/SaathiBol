import { useRef, useState } from 'react'

const MAX_DIM = 480

// Resizes a camera/gallery image client-side on a canvas so it fits cleanly in
// localStorage and syncs quickly over slow rural networks.
export function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('read-failed'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('decode-failed'))
      img.onload = () => {
        const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.65))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

const LABELS = [
  { id: 'rash', hi: 'दाने / त्वचा', en: 'Rash / skin' },
  { id: 'pallor', hi: 'पीली हथेली', en: 'Pale palm' },
  { id: 'swelling', hi: 'सूजन', en: 'Swelling' },
  { id: 'jaundice', hi: 'पीली आँखें', en: 'Yellow eyes' },
]

// Optional offline photo capture for visual symptoms (rashes, pallor, swelling,
// jaundice). Automatically disabled on stigma-safe (`private`) visits.
export default function PhotoCapture({ photo, onChange, lang, disabled }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [label, setLabel] = useState(LABELS[0].en)
  const [err, setErr] = useState('')
  const t = (hi, en) => (lang === 'en' ? en : hi)

  if (disabled) return null

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setErr('')
    try {
      const dataUrl = await compressImageFile(file)
      onChange({ dataUrl, label, capturedAt: new Date().toISOString(), status: 'pending', note: '' })
    } catch {
      setErr(t('फ़ोटो सेव नहीं हो सकी। फिर कोशिश कीजिए।', 'Could not read photo. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card photo-box" aria-label="Symptom photo">
      <div className="photo-head">
        <h2>
          📷 {t('लक्षण की फ़ोटो (वैकल्पिक)', 'Symptom photo (optional)')}
        </h2>
      </div>
      <div className="photo-tags">
        {LABELS.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`chip topic ${label === l.en ? 'sel' : ''}`}
            onClick={() => {
              setLabel(l.en)
              if (photo) onChange({ ...photo, label: l.en })
            }}
          >
            {lang === 'en' ? l.en : l.hi}
          </button>
        ))}
      </div>
      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
      {photo ? (
        <div className="photo-preview">
          <img src={photo.dataUrl} alt={photo.label || 'Symptom photo'} />
          <div className="photo-preview-bar">
            <span>{photo.label}</span>
            <button type="button" onClick={() => onChange(null)}>✕ {t('हटाएँ', 'Remove')}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="photo-btn" disabled={busy} onClick={() => inputRef.current?.click()}>
          📷 {busy ? t('फ़ोटो तैयार हो रही है…', 'Preparing photo…') : t('कैमरा खोलें / फ़ोटो जोड़ें', 'Open camera / attach photo')}
        </button>
      )}
      {err && <div className="muted tiny">{err}</div>}
    </section>
  )
}
