import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import { useLocations } from '../useProperties.js'
import { matchesText, norm, words } from '../search.js'

// Text input that suggests known locations ("Sector 62, Noida") while typing. Words can be typed in any order.
export default function LocationInput({ value, onChange, placeholder, className = 'input', ariaLabel = 'Location' }) {
  const options = useLocations()
  const [open, setOpen] = useState(false), [hi, setHi] = useState(-1), ref = useRef()
  const first = words(value)[0]
  const list = options.filter((o) => matchesText(o.label, value))
    .sort((a, b) => (first && norm(b.label).startsWith(first) ? 1 : 0) - (first && norm(a.label).startsWith(first) ? 1 : 0)).slice(0, 6)
  useEffect(() => {
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h)
  }, [])
  const pick = (o) => { onChange(o.label); setOpen(false); setHi(-1) }
  const key = (e) => {
    if (!open || !list.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((hi + 1) % list.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((hi - 1 + list.length) % list.length) }
    else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); pick(list[hi]) } // otherwise Enter submits the search form
    else if (e.key === 'Escape') setOpen(false)
  }
  return (
    <div ref={ref} className="relative w-full">
      <input className={className} placeholder={placeholder} aria-label={ariaLabel} role="combobox" aria-expanded={open && list.length > 0} aria-autocomplete="list" autoComplete="off"
        value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); setHi(-1) }} onFocus={() => setOpen(true)} onKeyDown={key} />
      {open && list.length > 0 && <ul role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-slate-200 bg-white py-1 text-left shadow-lift">
        {list.map((o, i) => (
          <li key={o.label} role="option" aria-selected={i === hi} onMouseDown={(e) => { e.preventDefault(); pick(o) }} onMouseEnter={() => setHi(i)}
            className={`flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm text-ink ${i === hi ? 'bg-blue-50' : ''}`}>
            <MapPin size={15} className="shrink-0 text-slate-400" /><span className="flex-1">{o.label}</span><span className="text-xs text-slate-500">{o.count} {o.count === 1 ? 'PG' : 'PGs'}</span>
          </li>))}
      </ul>}
    </div>)
}
