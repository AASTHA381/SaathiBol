// Full-screen lightbox modal so doctors & ANMs can tap any patient portrait or
// symptom photo to inspect it large, then tap anywhere outside or ✕ to close.
export default function ImageLightbox({ image, onClose }) {
  if (!image?.src) return null
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={image.caption || 'Full-size photo'} onClick={onClose}>
      <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-bar">
          <strong>{image.caption || 'Photo'}</strong>
          <button className="lightbox-close" onClick={onClose} aria-label="Close photo">✕</button>
        </div>
        <img className="lightbox-img" src={image.src} alt={image.caption || 'Patient photo'} />
      </div>
    </div>
  )
}
