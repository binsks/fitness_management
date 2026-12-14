import { num } from '../dashboard/util'

export const money = (value: unknown) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(num(value) ?? 0)
