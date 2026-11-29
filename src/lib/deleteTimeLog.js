import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { slotLabel, slotConflicts } from './timeSlots'
import { notifyBooked } from './notifyBooked'

// the time may have been booked again since the entry was deleted
function restore(log) {
  const taken = slotConflicts(log, useStore.getState().timeLogs)
  if (taken.length) { notifyBooked(taken, 'Could not undo'); return }
  useStore.getState().restoreTimeLog(log)
}

export async function deleteTimeLogWithConfirm(log) {
  const job = useStore.getState().tasks.find(t => t.id === log.taskId)
  const ok = await confirm({ title: 'Delete this time entry?', message: `${log.hours}h on “${job?.title || 'this job'}” (${log.date}, ${slotLabel(log)}) will be removed.`, details: ['The hours logged on the job will be reduced to match.'], confirmLabel: 'Delete entry', tone: 'danger' })
  if (!ok) return false
  const snapshot = useStore.getState().deleteTimeLog(log.id)
  if (snapshot) useToast.getState().show({ tone: 'danger', title: 'Time entry deleted', detail: `${log.hours}h · ${job?.title || ''}`, actions: [{ label: 'Undo', onClick: () => restore(snapshot) }] })
  return true
}
