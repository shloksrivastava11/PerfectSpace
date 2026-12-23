// Location search: "sector 62 noida", "noida sector 62" and "Sector-62, Noida" all find the same place.
// Every typed word must appear somewhere in the property's name, area, city or state (any order, partial words allowed).
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
export const words = (s) => norm(s).split(' ').filter(Boolean)
export const matchesText = (label, text) => { const h = norm(label); return words(text).every((t) => h.includes(t)) }
export const matchesLocation = (p, text) => matchesText([p.title, p.area, p.city, p.state, p.address].filter(Boolean).join(' '), text)
