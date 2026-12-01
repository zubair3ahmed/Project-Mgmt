import { useEffect, useState } from 'react'
import { Phone, PhoneOff } from 'lucide-react'
import clsx from 'clsx'
import { Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { useAccess } from '../lib/access'
import { formatMinutes } from '../lib/calls'

const clock = seconds => {
  const h = Math.floor(seconds / 3600)
  const mm = String(Math.floor(seconds / 60) % 60).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

// One press when a call starts, one when it ends. The timer keeps running across pages and reloads.
export default function CallButton({ className }) {
  const { isMember, staffId } = useAccess()
  const startedAt = useStore(s => s.activeCalls[staffId])
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (!startedAt) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [startedAt])

  if (!isMember) return null

  function end() {
    const call = useStore.getState().endCall(staffId)
    if (!call) return
    useToast.getState().show({ title: 'Call logged', detail: `${formatMinutes(Math.round(call.hours * 60))} · ${call.start}–${call.end}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().deleteTimeLog(call.id) }] })
  }

  if (!startedAt) {
    return (
      <Button variant="secondary" className={clsx('h-9 max-sm:w-9 max-sm:px-0', className)} aria-label="Start call" onClick={() => useStore.getState().startCall(staffId)}>
        <Phone size={16} /> <span className="max-sm:hidden">Start call</span>
      </Button>
    )
  }
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000))
  return (
    <Button variant="danger" className={clsx('h-9 max-sm:px-2', className)} aria-label={`End call, ${clock(elapsed)} so far`} onClick={end}>
      <PhoneOff size={16} /> <span className="max-sm:hidden">End call</span> <span className="font-mono tabular-nums">{clock(elapsed)}</span>
    </Button>
  )
}
