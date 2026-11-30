import { useMemo } from 'react'

/**
 * A custom hook is a function whose name starts with `use` and that calls other hooks.
 * It is React's version of a Vue composable. This one keeps one Intl formatter per component
 * (useMemo) instead of building a new one on every render.
 */
export function useMoney(currency = 'USD', locale = 'en-US') {
  const formatter = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }),
    [currency, locale],
  )
  return (value: number) => formatter.format(value)
}
