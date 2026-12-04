import { Phone, Trash2 } from 'lucide-react'
import Avatar from './Avatar'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { callLogs, callMinutes, formatMinutes, CALL_MODES } from '../lib/calls'
import { dayLabel, slotLabel } from '../lib/timeSlots'

async function remove(call) {
  const ok = await confirm({ title: 'Delete this call?', message: `The ${formatMinutes(Math.round(call.hours * 60))} call on ${call.date} will be removed.`, confirmLabel: 'Delete call', tone: 'danger' })
  if (!ok) return
  const snapshot = useStore.getState().deleteTimeLog(call.id)
  if (snapshot) useToast.getState().show({ tone: 'danger', title: 'Call deleted', actions: [{ label: 'Undo', onClick: () => useStore.getState().restoreTimeLog(snapshot) }] })
}

const totals = list => ({ all: callMinutes(list), desk: callMinutes(list.filter(c => c.mode === 'desk')), away: callMinutes(list.filter(c => c.mode === 'away')) })

// Calls for the days on screen. The admin compares time per person; a team member sees each call.
export default function CallLog({ entries, staff, perPerson, period, editable }) {
  const calls = callLogs(entries).sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start))
  const sum = totals(calls)
  const people = perPerson ? staff.map(s => ({ person: s, list: calls.filter(c => c.staffId === s.id) })).filter(r => r.list.length).sort((a, b) => callMinutes(b.list) - callMinutes(a.list)) : []

  return (
    <section aria-label="Calls" className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-surface-100 border-b border-surface-200">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-surface-900"><Phone size={14} /> Calls</h2>
          <p className="text-xs text-surface-500">{period}</p>
        </div>
        <p className="text-sm text-surface-500"><b className="text-lg font-mono text-surface-900" data-call-total>{formatMinutes(sum.all)}</b> · at desk {formatMinutes(sum.desk)} · away {formatMinutes(sum.away)}</p>
      </header>
      {!calls.length ? <p className="px-4 py-5 text-sm text-surface-500">No calls in this period.</p> : perPerson ? (
        <table className="w-full text-sm">
          <thead><tr className="text-xs text-surface-500"><th className="text-left font-semibold px-4 py-2">Staff</th><th className="text-right font-semibold px-2 py-2">Calls</th><th className="text-right font-semibold px-2 py-2 max-sm:hidden">At desk</th><th className="text-right font-semibold px-2 py-2 max-sm:hidden">Away</th><th className="text-right font-semibold px-4 py-2">Total time</th></tr></thead>
          <tbody>
            {people.map(({ person, list }) => {
              const t = totals(list)
              return (
                <tr key={person.id} className="border-t border-surface-200">
                  <td className="px-4 py-2"><span className="flex items-center gap-2"><Avatar name={person.name} size="sm" />{person.name}</span></td>
                  <td className="px-2 py-2 text-right font-mono">{list.length}</td>
                  <td className="px-2 py-2 text-right font-mono max-sm:hidden">{formatMinutes(t.desk)}</td>
                  <td className="px-2 py-2 text-right font-mono max-sm:hidden">{formatMinutes(t.away)}</td>
                  <td className="px-4 py-2 text-right font-mono font-semibold">{formatMinutes(t.all)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : (
        <ul className="divide-y divide-surface-200">
          {calls.map(c => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-surface-800"><span className="font-medium">{dayLabel(c.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span> · <span className="font-mono text-xs">{slotLabel(c)}</span></p>
                <p className="text-xs text-surface-500">{CALL_MODES[c.mode]}</p>
              </div>
              <span className="text-sm font-mono font-semibold text-surface-800">{formatMinutes(Math.round(c.hours * 60))}</span>
              {editable && <button type="button" onClick={() => remove(c)} aria-label="Delete call" className="w-8 h-8 flex items-center justify-center rounded-md text-surface-500 hover:bg-danger-light hover:text-danger"><Trash2 size={13} /></button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
