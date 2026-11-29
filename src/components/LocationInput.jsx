import { useEffect, useId, useRef, useState } from 'react'
import { MapPin, Plus } from 'lucide-react'
import clsx from 'clsx'
import { Input } from './FormField'
import Flag from './Flag'
import { hasGoogleMaps, searchCities, searchGoogle } from '../lib/places'
import { COUNTRIES } from '../lib/money'

// Type a few letters and pick a place, or keep exactly what you typed.
export default function LocationInput({ value, country, onType, onPick, className, ...props }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [remote, setRemote] = useState(null) // { query, places } from Google
  const [failed, setFailed] = useState(false)
  const token = useRef(null)
  const listId = useId()
  const query = value.trim()
  const live = hasGoogleMaps && !failed

  useEffect(() => {
    if (!open || !live || query.length < 2) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      token.current ||= crypto.randomUUID()
      searchGoogle(query, country, token.current, abort.signal)
        .then(places => setRemote({ query, places }))
        .catch(err => { if (err.name !== 'AbortError') setFailed(true) })
    }, 250)
    return () => { clearTimeout(timer); abort.abort() }
  }, [open, live, query, country])

  const places = query.length < 2 ? [] : live ? (remote?.query === query ? remote.places : []) : searchCities(query, country)
  const searching = live && query.length >= 2 && remote?.query !== query
  const exact = places.some(p => p.value.toLowerCase() === query.toLowerCase())
  const options = [...places, ...(query.length >= 2 && !exact && !searching ? [{ id: 'typed', typed: true, value: query }] : [])]
  const shown = open && (options.length > 0 || searching)

  function choose(option) {
    onPick(option.typed ? { location: option.value } : { location: option.value, country: option.country })
    token.current = null
    setOpen(false)
  }

  function onKeyDown(e) {
    if (!shown) {
      if (e.key === 'ArrowDown') setOpen(true)
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, options.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && options[active]) { e.preventDefault(); choose(options[active]) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false) } // closes the list, not the dialog
    else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div className="relative">
      <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
      <Input
        {...props}
        role="combobox"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={shown && options[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={e => { onType(e.target.value); setActive(0); setOpen(true) }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={clsx('pl-9', className)}
      />
      {shown && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 rounded-lg border border-surface-300 bg-surface-0 shadow-lg overflow-hidden" ref={el => el?.scrollIntoView({ block: 'nearest' })}>
          <ul id={listId} role="listbox" aria-label="Matching places" className="max-h-60 overflow-y-auto p-1">
            {options.map((o, i) => (
              <li
                key={o.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                onMouseDown={e => e.preventDefault()}
                onClick={() => choose(o)}
                onMouseEnter={() => setActive(i)}
                className={clsx('flex items-center gap-2 rounded-md px-2 py-2 cursor-pointer', i === active && 'bg-surface-100')}
              >
                {o.typed ? <Plus size={14} className="shrink-0 text-brand-700" /> : <Flag code={o.country} />}
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-surface-800 truncate">{o.typed ? `Use “${o.value}”` : o.name}</span>
                  {!o.typed && <span className="block text-xs text-surface-500 truncate">{[o.region, !live && COUNTRIES.find(c => c.code === o.country)?.name].filter(Boolean).join(' · ')}</span>}
                </span>
              </li>
            ))}
            {searching && <li className="px-2 py-2 text-xs text-surface-500">Searching…</li>}
          </ul>
          <p className="border-t border-surface-200 bg-surface-50 px-3 py-1.5 text-2xs text-surface-500">
            {live ? 'Places from Google Maps' : failed ? 'Google Maps is not responding. Showing the built-in city list.' : 'Built-in city list. Google Maps is not connected yet.'}
          </p>
        </div>
      )}
    </div>
  )
}
