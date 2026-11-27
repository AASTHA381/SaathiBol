import { CLUSTERS, WINDOW_HOURS, detectOutbreaks } from '../lib/radar.js'

function ago(iso) {
  const h = Math.round((Date.now() - new Date(iso)) / 3600000)
  return h < 1 ? 'under 1 h ago' : `${h} h ago`
}

export default function RadarCard({ cases }) {
  const { alerts, unlocated } = detectOutbreaks(cases)
  return (
    <section className={`radar ${alerts.some((a) => a.level === 'alert') ? 'hot' : ''}`} aria-label="Outbreak radar">
      <h2>
        📡 Outbreak radar <small>last {WINDOW_HOURS} hours</small>
      </h2>
      {alerts.length === 0 ? (
        <p className="muted">No clusters. A village needs 2+ similar cases to appear here.</p>
      ) : (
        <ul className="radar-list">
          {alerts.map((a) => {
            const c = CLUSTERS[a.cluster]
            return (
              <li key={a.id} className={`radar-item ${a.level}`}>
                <span className="radar-count">{a.count}</span>
                <div>
                  <div className="radar-title">
                    {c.icon} {c.en} · 📍 {a.village}
                  </div>
                  <div className="radar-sub">
                    {a.level === 'alert' ? 'ALERT: possible outbreak, please visit' : 'Watch: keep an eye on this village'}
                    {a.children > 0 && ` · ${a.children} child${a.children > 1 ? 'ren' : ''} under 5`} · latest {ago(a.latest)}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {unlocated > 0 && <p className="muted tiny">{unlocated} recent case{unlocated > 1 ? 's have' : ' has'} no village, so {unlocated > 1 ? 'they are' : 'it is'} not on the radar.</p>}
      <p className="muted tiny">Alert at 3+ cases, watch at 2, in one village. Demo only, not medical advice.</p>
    </section>
  )
}
