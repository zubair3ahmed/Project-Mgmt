import { useEffect, useState } from 'react'
import clsx from 'clsx'
import Modal from './Modal'
import Flag from './Flag'
import { FormField, Input, Select, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { BASE, CURRENCIES, currencyOf, currencyForCountry, formatMoney, fullMoney, quickValues } from '../lib/money'
import { isBilled } from '../lib/payments'

// short chip text: ₹10L, ₹1Cr, USD 50K
const chipLabel = (v, code) => formatMoney(v, code).replace(/\.0(?=L)/, '')

// Finance only: a project's currency, contract value and exchange rate.
export default function CommercialsModal({ project, onClose }) {
  const milestones = useStore(s => s.milestones)
  const [form, setForm] = useState({ currency: BASE, contractValue: '', fxRate: '' })
  const [errors, setErrors] = useState({})
  // invoiced and paid amounts are already fixed in the old currency
  const locked = !!project && milestones.some(m => m.projectId === project.id && isBilled(m))

  useEffect(() => {
    if (!project) return
    setErrors({})
    const currency = project.currency || currencyForCountry(project.country || 'IN')
    setForm({ currency, contractValue: project.contractValue ? String(project.contractValue) : '', fxRate: currency !== BASE && project.fxRate ? String(project.fxRate) : '' })
  }, [project])

  if (!project) return null
  const set = patch => { setForm(f => ({ ...f, ...patch })); setErrors({}) }
  const value = Number(form.contractValue)

  function submit(e) {
    e.preventDefault()
    const errs = {}
    if (!(value > 0)) errs.contractValue = 'Add the contract value'
    if (form.currency !== BASE && !(Number(form.fxRate) > 0)) errs.fxRate = 'Add the exchange rate, so reports can total this project'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const before = { currency: currencyOf(project), contractValue: project.contractValue, fxRate: project.fxRate }
    const amounts = useStore.getState().milestones.filter(m => m.projectId === project.id).map(m => [m.id, m.paymentAmount])
    useStore.getState().updateProject(project.id, { currency: form.currency, contractValue: value, fxRate: form.currency === BASE ? 1 : Number(form.fxRate) })
    useToast.getState().show({
      title: 'Contract saved', detail: `${project.name} · ${fullMoney(value, form.currency)}`,
      actions: [{ label: 'Undo', onClick: () => {
        useStore.getState().updateProject(project.id, before)
        amounts.forEach(([id, paymentAmount]) => useStore.getState().updateMilestone(id, { paymentAmount }))
      } }],
    })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title="Contract value">
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-surface-600">{project.name}</p>
        <FormField label="Contract value" required hint={locked ? 'The currency cannot change after a payment has been invoiced.' : value > 0 ? `${fullMoney(value, form.currency)} (${formatMoney(value, form.currency)})` : 'Choose the currency, then type the full amount without commas'}>
          <div className="flex gap-2">
            <Select aria-label="Currency" className="w-28 shrink-0 [&_[data-currency-name]]:hidden" disabled={locked} value={form.currency} onChange={e => set({ currency: e.target.value, fxRate: '' })}>
              {CURRENCIES.map(c => <option key={c.code} value={c.code}><Flag code={c.flag} /><span className="font-medium">{c.code}</span><span data-currency-name className="text-surface-500">{c.name}</span></option>)}
            </Select>
            <Input data-amount type="number" min="0" value={form.contractValue} onChange={e => set({ contractValue: e.target.value })} placeholder="e.g. 2500000" className={clsx(errors.contractValue && 'border-danger')} />
          </div>
          {errors.contractValue && <p className="text-xs text-danger" role="alert">{errors.contractValue}</p>}
        </FormField>
        <div className="flex flex-wrap items-center gap-2 -mt-2" role="group" aria-label="Quick contract values">
          <span className="text-xs text-surface-500">Quick value</span>
          {quickValues(form.currency).map(v => (
            <button key={v} type="button" onClick={() => set({ contractValue: String(v) })} className={clsx('h-8 px-3 rounded-md border text-sm font-medium whitespace-nowrap', value === v ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-surface-300 text-surface-600 hover:bg-surface-50')}>{chipLabel(v, form.currency)}</button>
          ))}
        </div>
        {form.currency !== BASE && (
          <FormField label={`Exchange rate: 1 ${form.currency} in ₹`} required hint="Your booked rate. Reports use it to total in rupees.">
            <Input type="number" min="0" step="any" value={form.fxRate} onChange={e => set({ fxRate: e.target.value })} placeholder="e.g. rate on the contract date" className={clsx(errors.fxRate && 'border-danger')} />
            {errors.fxRate && <p className="text-xs text-danger" role="alert">{errors.fxRate}</p>}
          </FormField>
        )}
        <p className="text-xs text-surface-500">Each milestone’s amount is its share of this value, set with Set breakup. Invoiced and paid milestones keep their amounts.</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save contract</Button>
        </div>
      </form>
    </Modal>
  )
}
