import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan'

/** Each state's capital, which is close enough for a day trip's estimate. */
const STATES: Record<string, { at: [number, number]; names: string[] }> = {
  'Kuala Lumpur': { at: [3.139, 101.6869], names: ['kuala lumpur', 'putrajaya'] },
  Selangor: { at: [3.0738, 101.5183], names: ['selangor', 'shah alam', 'petaling jaya', 'klang', 'sekinchan'] },
  Johor: { at: [1.4927, 103.7414], names: ['johor', 'mersing', 'muar', 'desaru'] },
  Kedah: { at: [6.1184, 100.3685], names: ['kedah', 'langkawi', 'alor setar'] },
  Kelantan: { at: [6.1254, 102.2381], names: ['kelantan', 'kota bharu', 'gua musang'] },
  Malacca: { at: [2.1896, 102.2501], names: ['malacca', 'melaka'] },
  'Negeri Sembilan': { at: [2.7258, 101.9424], names: ['negeri sembilan', 'seremban', 'port dickson'] },
  Pahang: { at: [3.8077, 103.326], names: ['pahang', 'kuantan', 'cameron', 'taman negara', 'tioman', 'genting'] },
  Penang: { at: [5.4141, 100.3288], names: ['penang', 'pinang', 'george town', 'georgetown'] },
  Perak: { at: [4.5975, 101.0901], names: ['perak', 'ipoh', 'taiping', 'pangkor'] },
  Perlis: { at: [6.4414, 100.1986], names: ['perlis', 'kangar'] },
  Sabah: { at: [5.9804, 116.0735], names: ['sabah', 'kota kinabalu', 'kinabalu', 'semporna', 'sandakan'] },
  Sarawak: { at: [1.5533, 110.3592], names: ['sarawak', 'kuching', 'miri', 'mulu', 'sibu'] },
  Terengganu: { at: [5.3302, 103.1408], names: ['terengganu', 'redang', 'perhentian'] },
}
export const STATE_NAMES = Object.keys(STATES)

export function stateOf(location: string) {
  const text = location.toLowerCase()
  return STATE_NAMES.find((state) => STATES[state].names.some((name) => text.includes(name))) ?? null
}

const clock = new Intl.DateTimeFormat('en-MY', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' })

/** Estimated times: 18° for Subuh and Isyak, as used in Malaysia, with Shafi'i Asar. */
export function prayerTimes(state: string, date: string) {
  const [latitude, longitude] = STATES[state].at
  const params = CalculationMethod.Other()
  params.fajrAngle = 18
  params.ishaAngle = 18
  // Published Malaysian times run about two minutes behind the bare calculation.
  params.adjustments = { fajr: 3, sunrise: 0, dhuhr: 3, asr: 1, maghrib: 2, isha: 2 }
  const [year, month, day] = date.split('-').map(Number)
  const times = new PrayerTimes(new Coordinates(latitude, longitude), new Date(year, month - 1, day), params)
  return [
    ['Subuh', times.fajr], ['Zohor', times.dhuhr], ['Asar', times.asr], ['Maghrib', times.maghrib], ['Isyak', times.isha],
  ].map(([name, time]) => ({ name: name as string, time: clock.format(time as Date) }))
}
