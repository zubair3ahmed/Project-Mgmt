// Builds the report as one CSV that opens in Excel or Google Sheets.
// Text that starts like a formula is prefixed so a spreadsheet never runs it.
const cell = v => {
  let s = String(v ?? '')
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = sections => sections
  .map(({ title, head, rows }) => [[title], ...(head ? [head] : []), ...rows].map(r => r.map(cell).join(',')).join('\r\n'))
  .join('\r\n\r\n')

export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function downloadCsv(filename, sections) {
  // the byte order mark makes Excel read the file as UTF-8
  const url = URL.createObjectURL(new Blob(['﻿' + toCsv(sections)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
