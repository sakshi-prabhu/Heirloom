import { Link } from 'react-router-dom'
import type { Ingredient } from '../data/mock'
import { useCalibrations } from '../data/store'
import { convert, fmtMl } from '../lib/units'
import { cx } from '../lib/cx'

/** Ingredients with the family's own measures converted ("2 katori ≈ 360 ml · 1½ cups"). */
export function IngredientList({ items, big = false }: { items: Ingredient[]; big?: boolean }) {
  const cals = useCalibrations()
  return (
    <ul className={cx('flex flex-col', big ? 'gap-4' : 'gap-3')}>
      {items.map((i, k) => {
        const conv = convert(i.qty, i.unit, cals)
        return (
          <li key={`${i.name}-${k}`} className="flex flex-col">
            <span className={cx('font-semibold', big && 'text-2xl')}>{i.name}</span>
            <span className={cx('text-muted', big && 'text-xl')}>
              {i.qty} {i.unit}
              {conv && <span className={big ? 'text-lg' : 'text-sm'}> {conv.text}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** "1 katori = 180 ml (the steel bowl with the dented rim)" for the measures this recipe uses. */
export function MeasuresNote({ items, canEdit }: { items: Ingredient[]; canEdit: boolean }) {
  const cals = useCalibrations()
  const used = cals.filter((c) => items.some((i) => i.unit?.toLowerCase() === c.unit))
  if (!used.length) return null
  return (
    <div className="text-sm text-muted mt-5 pt-4 border-t border-line">
      <p className="font-semibold text-ink mb-1">Your kitchen's measures</p>
      <ul>
        {used.map((c) => (
          <li key={c.unit}>
            1 {c.unit} = {fmtMl(c.ml)}{c.hint && ` (${c.hint})`}
          </li>
        ))}
      </ul>
      {canEdit && (
        <Link to="/kitchen" className="inline-flex items-center min-h-11 text-link font-semibold">
          Measure your bowls
        </Link>
      )}
    </div>
  )
}
