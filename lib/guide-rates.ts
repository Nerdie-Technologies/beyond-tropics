export const SERVICES = ['overland', 'mixed_overland', 'airport_transfer', 'hourly', 'custom'] as const
export type Service = (typeof SERVICES)[number]
export const UNITS = ['hour', 'half_day', 'day', 'trip', 'person'] as const
export type RateUnit = (typeof UNITS)[number]

export type GuideRate = { id: string; service: Service; label: string; price_rmy: number; unit: RateUnit; note: string }

export const SERVICE_LABELS: Record<Service, string> = {
  overland: 'Overland tour',
  mixed_overland: 'Mixed overland tour',
  airport_transfer: 'Airport transfer',
  hourly: 'Hourly guiding',
  custom: 'Custom service',
}
export const UNIT_LABELS: Record<RateUnit, string> = {
  hour: 'per hour',
  half_day: 'per half day',
  day: 'per day',
  trip: 'per trip',
  person: 'per person',
}
export const DEFAULT_UNIT: Record<Service, RateUnit> = {
  overland: 'day',
  mixed_overland: 'day',
  airport_transfer: 'trip',
  hourly: 'hour',
  custom: 'trip',
}

const ringgit = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
export const formatPrice = (price: number) => `RM ${ringgit.format(Number(price))}`
export const rateName = (rate: Pick<GuideRate, 'service' | 'label'>) => rate.service === 'custom' ? rate.label : SERVICE_LABELS[rate.service]
export const formatRate = (rate: Pick<GuideRate, 'price_rmy' | 'unit'>) => `${formatPrice(rate.price_rmy)} ${UNIT_LABELS[rate.unit]}`

/** Keeps every guide's services in the same order. */
export function sortRates<T extends { service: Service; price_rmy: number }>(rates: T[]) {
  return [...rates].sort((a, b) => SERVICES.indexOf(a.service) - SERVICES.indexOf(b.service) || a.price_rmy - b.price_rmy)
}
