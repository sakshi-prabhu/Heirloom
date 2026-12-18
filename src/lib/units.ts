import type { Calibration } from '../data/mock'

// Turning "2 katori" into millilitres with the family's own bowl. Plain code, not AI (as the PDF says).

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }
const WORDS: Record<string, number> = {
  aadha: 0.5, adha: 0.5, half: 0.5, paav: 0.25, pav: 0.25, quarter: 0.25, sawa: 1.25, dedh: 1.5, dhai: 2.5, dhaai: 2.5,
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, chaar: 4, char: 4, four: 4, paanch: 5, panch: 5, five: 5,
}

/** "2", "1/2", "1½", "1 1/2", "dedh", "2-3" (→ 2.5). undefined if it isn't a number ("to taste", "andaaz se"). */
export function parseQty(qty: string): number | undefined {
  const q = qty.trim().toLowerCase()
  if (!q) return undefined
  const range = q.match(/^(\S+)\s*(?:-|–|to|se)\s*(\S+)$/)
  if (range) {
    const [a, b] = [parseQty(range[1]), parseQty(range[2])]
    if (a !== undefined && b !== undefined) return (a + b) / 2
  }
  if (q in WORDS) return WORDS[q]
  let total = 0
  let found = false
  for (const part of q.replace(/([½¼¾⅓⅔])/g, ' $1').split(/\s+/)) {
    if (part in FRACTIONS) total += FRACTIONS[part]
    else if (/^\d+\/\d+$/.test(part)) {
      const [n, d] = part.split('/').map(Number)
      if (!d) return undefined
      total += n / d
    } else if (/^\d+(\.\d+)?$/.test(part)) total += Number(part)
    else return undefined
    found = true
  }
  return found ? total : undefined
}

const CUP = 240 // ml, the measuring cup most Indian recipe sites use

/** "≈ 360 ml · 1½ cups" for the family's measure, or undefined if it can't be converted. */
export function convert(qty: string, unit: string | undefined, cals: Calibration[]): { ml: number; text: string } | undefined {
  const c = unit ? cals.find((x) => x.unit === unit.toLowerCase()) : undefined
  const n = parseQty(qty)
  if (!c || n === undefined) return undefined
  const ml = n * c.ml
  return { ml, text: `≈ ${fmtMl(ml)}${ml >= 60 ? ` · ${fmtCups(ml / CUP)}` : ''}` }
}

export function fmtMl(ml: number) {
  if (ml >= 1000) return `${(Math.round(ml / 50) * 50 / 1000).toLocaleString('en-IN')} litre${ml >= 1050 ? 's' : ''}`
  return `${ml < 30 ? Math.round(ml) : Math.round(ml / 5) * 5} ml`
}

function fmtCups(cups: number) {
  const q = Math.round(cups * 4) / 4 // nearest quarter cup
  const whole = Math.floor(q)
  const frac = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[q - whole] ?? ''
  if (!whole && !frac) return 'a little under ¼ cup'
  const s = `${whole || ''}${frac}`
  return `${s} cup${q > 1 ? 's' : ''}`
}
