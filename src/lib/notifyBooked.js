import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { bookedMessage } from './timeSlots'

// The error notification shown whenever someone tries to book time that already has a job in it.
export function notifyBooked(conflicts, title = 'Time slot already booked') {
  useToast.getState().show({ tone: 'error', title, detail: bookedMessage(conflicts, useStore.getState().tasks) })
}
