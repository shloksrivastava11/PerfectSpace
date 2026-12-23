import { useEffect, useState } from 'react'
import { api } from './api.js'
import { properties as mock } from './data.js'
// Falls back to mock data only when the API is unreachable, so the UI still previews without a backend.
export function useProperties(query = 'limit=100') {
  const [s, setS] = useState({ properties: [], loading: true })
  useEffect(() => {
    api('/properties?' + query).then((d) => setS({ properties: d.properties, loading: false }))
      .catch(() => { console.warn('API unavailable, using mock data'); setS({ properties: mock, loading: false }) })
  }, [query])
  return s
}
export function useProperty(id) {
  const [s, setS] = useState({ property: null, loading: true })
  useEffect(() => {
    setS({ property: null, loading: true })
    api('/properties/' + id).then((d) => setS({ property: d.property, loading: false }))
      .catch(() => setS({ property: mock.find((x) => x.id === id) || null, loading: false }))
  }, [id])
  return s
}
// Suggestions for the location search: every city, then every "area, city" of live listings.
const buildLocations = (rows) => {
  const cities = new Map(), areas = []
  for (const r of rows) {
    if (!r.city) continue
    cities.set(r.city, (cities.get(r.city) || 0) + r.count)
    if (r.area) areas.push({ label: `${r.area}, ${r.city}`, count: r.count })
  }
  return [...cities].map(([label, count]) => ({ label, count })).concat(areas)
}
export function useLocations() {
  const [opts, setOpts] = useState([])
  useEffect(() => {
    api('/properties/locations').then((d) => setOpts(buildLocations(d.locations)))
      .catch(() => setOpts(buildLocations(mock.map((p) => ({ city: p.city, area: p.area, count: 1 })))))
  }, [])
  return opts
}
