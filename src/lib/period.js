// The calendar filter for revenue collected: one month, any date range, or a whole year.
import { todayISO, parseDate } from './timeSlots'

export const PERIOD_MODES = [['month', 'Month'], ['range', 'Date range'], ['year', 'Year']]

export const defaultPeriod = () => {
  const today = todayISO()
  return { mode: 'year', month: today.slice(0, 7), year: today.slice(0, 4), from: `${today.slice(0, 4)}-01-01`, to: today }
}

export function inPeriod(date, p) {
  if (!date) return false
  if (p.mode === 'month') return date.startsWith(p.month)
  if (p.mode === 'year') return date.startsWith(p.year)
  return (!p.from || date >= p.from) && (!p.to || date <= p.to)
}

const day = d => (d ? parseDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '…')

export function periodLabel(p) {
  if (p.mode === 'month') return p.month ? parseDate(`${p.month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'No month chosen'
  if (p.mode === 'year') return p.year
  return `${day(p.from)} to ${day(p.to)}`
}

export const paidIn = (milestones, p) => milestones.filter(m => m.paymentStatus === 'paid' && inPeriod(m.paidDate, p))

// the years there is anything to show for, newest first
export const paidYears = milestones => [...new Set([todayISO().slice(0, 4), ...milestones.filter(m => m.paidDate).map(m => m.paidDate.slice(0, 4))])].sort().reverse()
