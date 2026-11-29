// Each project is priced in its own currency. Totals across projects (dashboard, reports, staff
// earnings) are in the firm's base currency, rupees, using the exchange rate saved on the project.
// Staff rates and salaries are in rupees.

export const BASE = 'INR'

export const CURRENCIES = [
  ['INR', 'Indian Rupee', 'IN'],
  ['AED', 'UAE Dirham', 'AE'],
  ['SAR', 'Saudi Riyal', 'SA'],
  ['QAR', 'Qatari Riyal', 'QA'],
  ['OMR', 'Omani Rial', 'OM'],
  ['KWD', 'Kuwaiti Dinar', 'KW'],
  ['SGD', 'Singapore Dollar', 'SG'],
  ['GBP', 'British Pound', 'GB'],
  ['EUR', 'Euro', 'EU'],
  ['USD', 'US Dollar', 'US'],
  ['CAD', 'Canadian Dollar', 'CA'],
  ['AUD', 'Australian Dollar', 'AU'],
].map(([code, name, flag]) => ({ code, name, flag }))

export const COUNTRIES = [
  ['IN', 'India', 'INR'],
  ['AE', 'United Arab Emirates', 'AED'],
  ['SA', 'Saudi Arabia', 'SAR'],
  ['QA', 'Qatar', 'QAR'],
  ['OM', 'Oman', 'OMR'],
  ['KW', 'Kuwait', 'KWD'],
  ['SG', 'Singapore', 'SGD'],
  ['GB', 'United Kingdom', 'GBP'],
  ['DE', 'Germany', 'EUR'],
  ['US', 'United States', 'USD'],
  ['CA', 'Canada', 'CAD'],
  ['AU', 'Australia', 'AUD'],
].map(([code, name, currency]) => ({ code, name, currency }))

export const currencyForCountry = code => COUNTRIES.find(c => c.code === code)?.currency || BASE
export const currencyOf = project => project?.currency || BASE
export const rateOf = project => (currencyOf(project) === BASE ? 1 : Number(project?.fxRate) || 0)
export const toBase = (amount, project) => (amount || 0) * rateOf(project)

// short form for tables and cards: ₹2.50Cr, ₹25.0L, AED 1.2M
export function formatMoney(amount, code = BASE) {
  const sign = amount < 0 ? '-' : ''
  const v = Math.abs(amount || 0)
  if (code !== BASE) return `${sign}${code} ${new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(v)}`
  if (v >= 1e7) return `${sign}₹${+(v / 1e7).toFixed(2)}Cr`
  if (v >= 1e5) return `${sign}₹${(v / 1e5).toFixed(1)}L`
  if (v >= 1000) return `${sign}₹${(v / 1000).toFixed(0)}K`
  return `${sign}₹${Math.round(v)}`
}

// every digit, for confirmations and payment requests
export const fullMoney = (amount, code = BASE) =>
  code === BASE ? `₹${Math.round(amount || 0).toLocaleString('en-IN')}` : `${code} ${Math.round(amount || 0).toLocaleString('en-US')}`

export const quickValues = code => (code === BASE ? [1e6, 2.5e6, 5e6, 1e7, 2e7] : [1e4, 5e4, 1e5, 5e5, 1e6])
