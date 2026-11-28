import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { slotLabel } from './timeSlots'

export async function deleteTimeLogWithConfirm(log) {
  const job = useStore.getState().tasks.find(t => t.id === log.taskId)
  const ok = await confirm({ title: 'Delete this time entry?', message: `${log.hours}h on “${job?.title || 'this job'}” (${log.date}, ${slotLabel(log)}) will be removed.`, details: ['The hours logged on the job will be reduced to match.'], confirmLabel: 'Delete entry', tone: 'danger' })
  if (!ok) return false
  const snapshot = useStore.getState().deleteTimeLog(log.id)
  if (snapshot) useToast.getState().show({ tone: 'danger', title: 'Time entry deleted', detail: `${log.hours}h · ${job?.title || ''}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().restoreTimeLog(snapshot) }] })
  return true
}
