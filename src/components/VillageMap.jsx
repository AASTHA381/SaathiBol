import { villageMapData } from '../lib/analytics.js'

const COLOR = { urgent: '#d92d20', phc: '#f79009', home: '#12a150' }

// Offline-safe SVG village cluster map. Tapping any village pin filters the
// ANM dashboard to that village (tap again to clear).
export default function VillageMap({ cases, selectedVillage, onSelect }) {
  const nodes = villageMapData(cases)
  if (nodes.length === 0) return null

  return (
    <section className="card vmap" aria-label="Village cluster map">
      <div className="vmap-head">
        <h2>
          🗺️ Village map <small>offline cluster view · tap a village to filter</small>
        </h2>
        {selectedVillage && (
          <button className="vmap-clear" onClick={() => onSelect('')}>
            Show all
          </button>
        )}
      </div>

      <svg className="vmap-svg" viewBox="0 0 360 180" role="img" aria-label="Village health clusters">
        <rect width="360" height="180" rx="14" fill="#eef6f4" />
        {/* Subtle rural road lines */}
        <path d="M 10 90 Q 180 65 350 96" stroke="#d0e2de" strokeWidth="4" fill="none" strokeDasharray="6 6" />
        <path d="M 180 12 Q 170 90 192 170" stroke="#d0e2de" strokeWidth="3" fill="none" strokeDasharray="5 5" />

        {nodes.map((n) => {
          const active = selectedVillage && selectedVillage === n.key
          const r = Math.min(26, 14 + n.total * 2)
          return (
            <g
              key={n.key}
              className="vmap-node"
              transform={`translate(${n.x}, ${n.y})`}
              onClick={() => onSelect(active ? '' : n.key)}
              role="button"
              tabIndex={0}
              aria-label={`${n.village}: ${n.total} cases`}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(active ? '' : n.key)}
            >
              {n.radarLevel === 'alert' && <circle r={r + 8} fill={COLOR.urgent} opacity="0.2" />}
              <circle r={r} fill={COLOR[n.severity]} stroke={active ? '#12302c' : '#fff'} strokeWidth={active ? 3.5 : 2.5} />
              <text textAnchor="middle" dy="5" fill="#fff" fontSize="13" fontWeight="800">
                {n.total}
              </text>
              <text textAnchor="middle" y={r + 15} fill="#12302c" fontSize="12" fontWeight="700">
                {n.village}{n.radarLevel === 'alert' ? ' 🚨' : ''}
              </text>
            </g>
          )
        })}
      </svg>

      <div className="vmap-legend">
        <span><i style={{ background: COLOR.urgent }} /> Alert / Urgent</span>
        <span><i style={{ background: COLOR.phc }} /> Watch / PHC</span>
        <span><i style={{ background: COLOR.home }} /> Home care</span>
      </div>
    </section>
  )
}
