import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Clock } from 'lucide-react'
import clsx from 'clsx'
import { Input } from './FormField'
import { parseTime } from '../lib/parseTime'

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'))
const WIDTH = 288
const HEIGHT = 330

function Cell({ selected, onClick, children, label }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} aria-label={label}
      className={clsx('h-9 rounded-md text-sm font-mono tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600',
        selected ? 'bg-brand-600 text-white font-semibold' : 'text-surface-700 hover:bg-surface-100')}>
      {children}
    </button>
  )
}

// A time you can type in any common way, or pick in two taps: the hour, then the minute.
// The picker is drawn over the page, so a dialog's edge never cuts it off.
export default function TimeField({ value, onChange, className, autoFocus, ...props }) {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState(null) // { left, top } of the picker on screen
  const [bad, setBad] = useState(false)
  const [text, setText] = useState(value || '')
  const box = useRef(null)
  const panelId = useId()
  const [hour, minute] = value ? value.split(':') : ['', '']

  useEffect(() => { setText(value || '') }, [value])

  // under the field, or above it when there is no room below; kept on screen, and following the field
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      if (!box.current) return
      const field = box.current.getBoundingClientRect()
      const below = window.innerHeight - field.bottom
      const up = below < HEIGHT && field.top > below
      setPlace({
        left: Math.max(12, Math.min(field.left, window.innerWidth - WIDTH - 12)),
        top: up ? Math.max(12, field.top - HEIGHT - 4) : field.bottom + 4,
      })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open])

  // text that is not a time is kept and flagged, and the time is cleared so it cannot be saved by mistake
  function commit() {
    const parsed = parseTime(text)
    if (parsed) { onChange(parsed); setText(parsed); setBad(false) }
    else { onChange(''); setBad(text.trim() !== '') }
  }

  function key(e) {
    if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false) } // closes the picker, not the dialog
    else if (e.key === 'Enter') { e.preventDefault(); commit(); if (parseTime(text)) setOpen(false) } // never submits the form from here
    else if (e.key === 'ArrowDown') setOpen(true)
  }

  return (
    <div ref={box} className="relative" onBlur={() => { setOpen(false); commit() }} onKeyDown={key}>
      <Clock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
      <Input
        {...props}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        inputMode="text"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="e.g. 2:30 pm"
        value={text}
        onChange={e => { setText(e.target.value); setBad(false); if (!e.target.value.trim()) onChange('') }}
        aria-invalid={bad || undefined}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        className={clsx('pl-9 font-mono', bad && 'border-danger', className)}
      />
      {bad && <p role="alert" className="mt-1 text-xs text-danger">Try 2:30 pm or 14:30</p>}
      {open && place && createPortal(
        // pressing inside the picker must not take focus from the field, or it would close before the tap lands
        <div id={panelId} data-panel role="group" aria-label="Pick a time" onMouseDown={e => e.preventDefault()} style={{ left: place.left, top: place.top, width: WIDTH }}
          className="fixed z-[80] max-w-[calc(100vw-1.5rem)] rounded-lg border border-surface-300 bg-surface-0 p-3 shadow-lg">
          <p className="mb-1.5 text-2xs font-semibold uppercase tracking-wide text-surface-500">Hour</p>
          <div className="grid grid-cols-6 gap-1">
            {HOURS.map(h => <Cell key={h} selected={h === hour} label={`${h} hours`} onClick={() => { onChange(`${h}:${minute || '00'}`); setText(`${h}:${minute || '00'}`); setBad(false) }}>{h}</Cell>)}
          </div>
          <p className="mb-1.5 mt-3 text-2xs font-semibold uppercase tracking-wide text-surface-500">Minute</p>
          <div className="grid grid-cols-6 gap-1">
            {MINUTES.map(m => <Cell key={m} selected={m === minute} label={`${m} minutes`} onClick={() => { const v = `${hour || String(new Date().getHours()).padStart(2, '0')}:${m}`; onChange(v); setText(v); setBad(false); setOpen(false) }}>{m}</Cell>)}
          </div>
          <p className="mt-3 text-xs text-surface-500">You can also type it: 2:30 pm, 1430 or 9.</p>
        </div>,
        document.body
      )}
    </div>
  )
}
