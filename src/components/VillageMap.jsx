import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { villageMapData } from '../lib/analytics.js'

const COLOR = { urgent: '#d92d20', phc: '#f79009', home: '#12a150' }

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

// Real interactive OpenStreetMap (Leaflet) map of Uttar Pradesh villages with
// outbreak clustering halos and predictive risk popups. Zero API keys required.
export default function VillageMap({ cases, selectedVillage, onSelect, online = true }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const nodes = useMemo(() => villageMapData(cases), [cases])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [27.36, 80.98], // Sitapur / Barabanki / Lucknow belt, Uttar Pradesh
      zoom: 10,
      scrollWheelZoom: false,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const group = layerRef.current
    if (!map || !group) return
    group.clearLayers()
    if (!nodes.length) return

    const bounds = []
    for (const n of nodes) {
      bounds.push([n.lat, n.lng])
      const color = COLOR[n.severity]
      const active = selectedVillage && selectedVillage === n.key

      // Outbreak risk halo (radius in metres on the real map)
      const radiusM = n.radarLevel === 'alert' ? 4200 : n.radarLevel === 'watch' ? 2800 : 1400
      L.circle([n.lat, n.lng], {
        radius: radiusM,
        color,
        weight: active ? 3 : 1.5,
        fillColor: color,
        fillOpacity: n.radarLevel === 'alert' ? 0.24 : 0.14,
      }).addTo(group)

      // Numbered cluster marker
      const size = Math.min(44, 28 + n.total * 2)
      const icon = L.divIcon({
        className: 'up-pin-wrap',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div class="up-pin ${n.severity} ${n.radarLevel === 'alert' ? 'pulse-pin' : ''} ${active ? 'active-pin' : ''}" style="width:${size}px;height:${size}px">${n.total}</div>`,
      })

      const marker = L.marker([n.lat, n.lng], { icon, title: `${n.village}: ${n.total} cases` }).addTo(group)
      marker.bindPopup(
        `<div class="up-popup">` +
          `<strong>📍 ${esc(n.village)}</strong> <span class="up-dist">(${esc(n.district)})</span>` +
          `<div>Total: <b>${n.total}</b> · Urgent: <b>${n.urgent}</b> · PHC: <b>${n.phc}</b> · Home: <b>${n.home}</b></div>` +
          `<div class="up-pred ${n.severity}">${n.radarLevel === 'alert' ? '🚨 ' : ''}${esc(n.prediction)}</div>` +
          `</div>`,
      )
      marker.on('click', () => onSelect?.(active ? '' : n.key))
    }

    if (bounds.length === 1) map.setView(bounds[0], 11)
    else map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 })
  }, [nodes, selectedVillage, onSelect])

  return (
    <section className="card vmap" aria-label="Uttar Pradesh outbreak cluster map">
      <div className="vmap-head">
        <h2>
          🗺️ Uttar Pradesh Outbreak Map <small>OpenStreetMap · tap a cluster to filter</small>
        </h2>
        {selectedVillage && (
          <button className="vmap-clear" onClick={() => onSelect?.('')}>
            Show all
          </button>
        )}
      </div>

      {!online && <div className="muted tiny">📴 Offline — map tiles need internet, but village coordinates & filters still work.</div>}

      <div ref={containerRef} className="leaflet-box" />

      {nodes.length > 0 && (
        <div className="vmap-chips">
          {nodes.map((n) => (
            <button
              key={n.key}
              className={`pill filter-pill ${selectedVillage === n.key ? 'sel' : ''}`}
              onClick={() => onSelect?.(selectedVillage === n.key ? '' : n.key)}
            >
              📍 {n.village} ({n.total}){n.radarLevel === 'alert' ? ' 🚨' : ''}
            </button>
          ))}
        </div>
      )}

      <div className="vmap-legend">
        <span><i style={{ background: COLOR.urgent }} /> Outbreak Alert / Urgent (3+ in 72h)</span>
        <span><i style={{ background: COLOR.phc }} /> Early Watch / PHC (2 in 72h)</span>
        <span><i style={{ background: COLOR.home }} /> Baseline / Home care</span>
      </div>
    </section>
  )
}
