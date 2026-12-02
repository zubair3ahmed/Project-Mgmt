// Invoices are made in the browser: a printable HTML file to download, and an email draft.
// There is no mail server yet, so sending is done from the finance person's own mail app.
import { fullMoney } from './money'

export const nextInvoiceNumber = (milestones, year = new Date().getFullYear()) => {
  const used = milestones.map(m => m.invoice?.number).filter(n => n?.startsWith(`INV-${year}-`)).map(n => Number(n.split('-')[2]) || 0)
  return `INV-${year}-${String(Math.max(0, ...used) + 1).padStart(3, '0')}`
}

export function invoiceTotals(amount, taxPercent) {
  const tax = Math.round((amount * (Number(taxPercent) || 0)) / 100)
  return { amount, tax, total: amount + tax }
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function invoiceHtml({ invoice, milestone, project, client, company, code }) {
  const t = invoiceTotals(milestone.paymentAmount, invoice.taxPercent)
  const row = (label, value, strong) => `<tr><td>${esc(label)}</td><td class="r">${strong ? '<b>' : ''}${esc(value)}${strong ? '</b>' : ''}</td></tr>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(invoice.number)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#101828;max-width:720px;margin:40px auto;padding:0 20px}h1{margin:0;font-size:24px}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:8px 0;border-bottom:1px solid #d0d5dd}.r{text-align:right}.m{color:#475467}</style></head><body>
<h1>Invoice ${esc(invoice.number)}</h1>
<p class="m">${esc(company)}<br>Date: ${esc(invoice.date)}<br>Due: ${esc(invoice.dueDate || 'On receipt')}</p>
<p><b>Bill to</b><br>${esc(client?.name || 'Client')}${client?.contact ? `<br>${esc(client.contact)}` : ''}${invoice.email ? `<br>${esc(invoice.email)}` : ''}</p>
<p><b>Project</b><br>${esc(project.name)}, ${esc(project.location)}</p>
<table>${row(milestone.weightage > 0 ? `${milestone.name} (${milestone.weightage}% of the contract)` : milestone.name, fullMoney(t.amount, code))}${t.tax ? row(`Tax at ${invoice.taxPercent}%`, fullMoney(t.tax, code)) : ''}${row('Amount due', fullMoney(t.total, code), true)}</table>
${invoice.notes ? `<p class="m">${esc(invoice.notes)}</p>` : ''}
</body></html>`
}

export function invoiceMail({ invoice, milestone, project, client, company, code }) {
  const t = invoiceTotals(milestone.paymentAmount, invoice.taxPercent)
  const subject = `Invoice ${invoice.number} for ${project.name}`
  const body = [`Dear ${client?.contact || client?.name || 'Sir or Madam'},`, '', `Please find our invoice ${invoice.number} for the milestone "${milestone.name}" on ${project.name}.`, `Amount due: ${fullMoney(t.total, code)}`, `Due: ${invoice.dueDate || 'on receipt'}`, '', 'The invoice is attached.', '', 'Regards,', company].join('\n')
  return `mailto:${encodeURIComponent(invoice.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export function downloadInvoice(data) {
  const url = URL.createObjectURL(new Blob([invoiceHtml(data)], { type: 'text/html' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${data.invoice.number}.html` })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
