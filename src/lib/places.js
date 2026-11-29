// Location search. With a Google Maps API key it asks Google Places; without one (or if Google
// fails) it searches the short city list below. See .env.example for how to add the key.

// vite.config.js puts the key in only for the dev server and Vercel builds, never in the committed dist/
const KEY = typeof __GOOGLE_MAPS_KEY__ === 'string' ? __GOOGLE_MAPS_KEY__ : ''
export const hasGoogleMaps = !!KEY

const CITIES = {
  IN: 'Bangalore:Karnataka|Bandra:Mumbai, Maharashtra|Banashankari:Bangalore, Karnataka|Mumbai:Maharashtra|Pune:Maharashtra|Chennai:Tamil Nadu|Hyderabad:Telangana|Delhi:Delhi|New Delhi:Delhi|Gurgaon:Haryana|Noida:Uttar Pradesh|Kolkata:West Bengal|Ahmedabad:Gujarat|Surat:Gujarat|Jaipur:Rajasthan|Kochi:Kerala|Coimbatore:Tamil Nadu|Nagpur:Maharashtra|Lucknow:Uttar Pradesh|Indore:Madhya Pradesh|Chandigarh:Chandigarh|Mysore:Karnataka|Mangalore:Karnataka|Visakhapatnam:Andhra Pradesh|Bhubaneswar:Odisha',
  AE: 'Dubai:Dubai|Abu Dhabi:Abu Dhabi|Sharjah:Sharjah|Ajman:Ajman|Al Ain:Abu Dhabi|Ras Al Khaimah:Ras Al Khaimah',
  SA: 'Riyadh:Riyadh Province|Jeddah:Makkah Province|Dammam:Eastern Province|Mecca:Makkah Province|Medina:Madinah Province|Khobar:Eastern Province',
  QA: 'Doha:Doha|Al Rayyan:Al Rayyan|Lusail:Al Daayen|Al Wakrah:Al Wakrah',
  OM: 'Muscat:Muscat|Salalah:Dhofar|Sohar:North Al Batinah',
  KW: 'Kuwait City:Al Asimah|Hawally:Hawalli|Salmiya:Hawalli',
  SG: 'Singapore:Singapore|Jurong East:Singapore|Tampines:Singapore',
  GB: 'London:England|Manchester:England|Birmingham:England|Bristol:England|Leeds:England|Edinburgh:Scotland|Bangor:Wales',
  DE: 'Berlin:Berlin|Munich:Bavaria|Hamburg:Hamburg|Frankfurt:Hesse|Bonn:North Rhine-Westphalia',
  US: 'New York:New York|Los Angeles:California|Chicago:Illinois|Houston:Texas|San Francisco:California|Boston:Massachusetts|Seattle:Washington|Bangor:Maine',
  CA: 'Toronto:Ontario|Vancouver:British Columbia|Montreal:Quebec|Calgary:Alberta|Banff:Alberta',
  AU: 'Sydney:New South Wales|Melbourne:Victoria|Brisbane:Queensland|Perth:Western Australia|Bankstown:New South Wales',
}

const PLACES = Object.entries(CITIES).flatMap(([country, list]) => list.split('|').map(item => {
  const [name, region] = item.split(':')
  return { id: `${country}-${name}`, name, region, country }
}))

// matches the start of a word, the chosen country first
export function searchCities(query, country, limit = 6) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hit = p => p.name.toLowerCase().startsWith(q) || p.name.toLowerCase().includes(` ${q}`)
  const found = PLACES.filter(hit)
  return [...found.filter(p => p.country === country), ...found.filter(p => p.country !== country)].slice(0, limit)
    .map(p => ({ ...p, value: p.name }))
}

// Places API (New). `token` groups the keystrokes of one search for billing.
export async function searchGoogle(query, country, token, signal) {
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY },
    body: JSON.stringify({ input: query.trim(), sessionToken: token, includedRegionCodes: [country.toLowerCase()] }),
  })
  if (!res.ok) throw new Error(`Google Places ${res.status}`)
  const data = await res.json()
  return (data.suggestions || []).map(s => s.placePrediction).filter(Boolean).map(p => {
    const name = p.structuredFormat?.mainText?.text || p.text?.text
    const region = p.structuredFormat?.secondaryText?.text || ''
    const area = region.split(',')[0].trim()
    return { id: p.placeId, name, region, country, value: area && area !== name ? `${name}, ${area}` : name }
  })
}
