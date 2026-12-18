export type EntryKind = 'income' | 'expense'
export type PaymentMethod = 'efectivo' | 'transferencia'
export const PAYMENT_METHODS: PaymentMethod[] = ['efectivo', 'transferencia']

/** Un movimiento de caja: una venta o un gasto. El total es quantity × unitValue. */
export type Entry = {
  id: string
  kind: EntryKind
  date: string // YYYY-MM-DD
  concept: string
  category: string
  quantity: number
  unitValue: number
  stockDeducted: boolean
  paymentMethod: PaymentMethod | null // las ventas anteriores a este dato quedan sin medio
}

export type NewEntry =
  | { kind: 'income'; date: string; productId: string; quantity: number; unitValue: number | null; deductStock: boolean; note: string; paymentMethod: PaymentMethod }
  | { kind: 'expense'; date: string; concept: string; category: string; unitValue: number }

export const EXPENSE_CATEGORIES = ['Mercancía', 'Empaques', 'Domicilios', 'Publicidad', 'Servicios', 'Otros']

export const entryTotal = (e: Entry) => e.quantity * e.unitValue

/** Fecha de hoy en Colombia, sin importar la zona horaria del equipo. */
export const todayInBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())

export function summarize(entries: Entry[], month: string) {
  const [year, m] = month.split('-').map(Number)
  const days = Array.from({ length: new Date(year, m, 0).getDate() }, () => ({ income: 0, expense: 0 }))
  let income = 0
  let expense = 0
  let units = 0
  const byMethod: Record<PaymentMethod, number> = { efectivo: 0, transferencia: 0 }
  for (const e of entries) {
    const total = entryTotal(e)
    const day = days[Number(e.date.slice(8, 10)) - 1]
    if (day) day[e.kind] += total
    if (e.kind === 'income') {
      income += total
      units += e.quantity
      if (e.paymentMethod) byMethod[e.paymentMethod] += total
    } else {
      expense += total
    }
  }
  return { income, expense, balance: income - expense, units, byMethod, days }
}
