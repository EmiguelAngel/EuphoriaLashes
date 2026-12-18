import { ArrowLeft, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/Button'
import { TextField } from '../components/TextField'
import { EXPENSE_CATEGORIES, entryTotal, summarize, todayInBogota, type Entry, type NewEntry } from '../lib/finance'
import { createEntry, deleteEntry, listEntries } from '../lib/financeApi'
import { formatPrice } from '../lib/format'
import { listProducts } from '../lib/products'
import type { Product } from '../lib/types'

const INCOME_COLOR = '#b4527a'
const EXPENSE_COLOR = '#2a78d6'

const card = 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5'
const field = 'w-full rounded-xl bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-el-strong'

/** "18.000" o "$18000" → 18000. Los pesos no usan decimales. */
const pesos = (text: string) => Number(text.replace(/[^\d]/g, ''))

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-neutral-700">{label}</span>
      {children}
    </label>
  )
}

function Stat({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className={card}>
      <div className="text-xs font-semibold text-neutral-600">{label}</div>
      <div className={`mt-1 text-xl font-extrabold tabular-nums sm:text-2xl ${alert ? 'text-red-700' : 'text-neutral-900'}`}>{value}</div>
    </div>
  )
}

function Chart({ days }: { days: { income: number; expense: number }[] }) {
  const [day, setDay] = useState<number | null>(null)
  const max = Math.max(1, ...days.flatMap((d) => [d.income, d.expense]))
  const height = (value: number) => (value ? `${Math.max(2, (value / max) * 100)}%` : 0)

  return (
    <section className={card} aria-label="Ingresos y gastos por día">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-neutral-900">Por día</h2>
        <div className="flex gap-4 text-xs text-neutral-700">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: INCOME_COLOR }} /> Ingresos
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: EXPENSE_COLOR }} /> Gastos
          </span>
        </div>
      </div>
      <p className="mt-2 min-h-4 text-xs tabular-nums text-neutral-600" aria-live="polite">
        {day === null
          ? `Barra más alta: ${formatPrice(max === 1 ? 0 : max)}. Toca un día para ver sus cifras.`
          : `Día ${day + 1}: ingresos ${formatPrice(days[day].income)} · gastos ${formatPrice(days[day].expense)}`}
      </p>
      <div className="mt-2 flex h-36 gap-px border-b border-black/10 sm:gap-1">
        {days.map((d, i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setDay(i)}
            onFocus={() => setDay(i)}
            onClick={() => setDay(i)}
            aria-label={`Día ${i + 1}: ingresos ${formatPrice(d.income)}, gastos ${formatPrice(d.expense)}`}
            className={`flex h-full min-w-0 flex-1 items-end justify-center gap-px rounded-t ${day === i ? 'bg-black/5' : ''}`}
          >
            <span className="w-1/2 max-w-2 rounded-t" style={{ height: height(d.income), background: INCOME_COLOR }} />
            <span className="w-1/2 max-w-2 rounded-t" style={{ height: height(d.expense), background: EXPENSE_COLOR }} />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-neutral-500">
        <span>1</span>
        <span>{Math.ceil(days.length / 2)}</span>
        <span>{days.length}</span>
      </div>
    </section>
  )
}

export function FinancePage() {
  const today = todayInBogota()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const emptySale = { date: today, productId: '', quantity: '1', price: '', deductStock: true, note: '' }
  const emptyExpense = { date: today, concept: '', category: EXPENSE_CATEGORIES[0], value: '' }
  const [sale, setSale] = useState(emptySale)
  const [expense, setExpense] = useState(emptyExpense)

  const load = useCallback(async () => {
    const [list, prods] = await Promise.all([listEntries(month), listProducts()])
    setEntries(list)
    setProducts([...prods].sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })))
  }, [month])

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Algo salió mal')

  useEffect(() => {
    setEntries(null)
    setError(null)
    load().catch(fail)
  }, [load])

  async function run(task: () => Promise<void>, done: string) {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await task()
      setMessage(done)
      await load()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  function save(event: FormEvent, entry: NewEntry, reset: () => void) {
    event.preventDefault()
    const monthName = entry.date.slice(0, 7) === month ? '' : ' Quedó en otro mes: cámbialo arriba para verlo.'
    void run(async () => {
      await createEntry(entry)
      reset()
    }, `${entry.kind === 'income' ? 'Venta registrada.' : 'Gasto registrado.'}${monthName}`)
  }

  function remove(entry: Entry) {
    const restore = entry.stockDeducted ? ' Las unidades vuelven al stock.' : ''
    if (window.confirm(`¿Eliminar "${entry.concept}"?${restore}`)) void run(() => deleteEntry(entry.id), 'Eliminado.')
  }

  const selected = products.find((p) => p.id === sale.productId)
  const summary = summarize(entries ?? [], month)

  return (
    <div className="min-h-dvh bg-el-bg">
      <header className="border-b border-black/5 bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <h1 className="text-lg font-bold text-neutral-900">Ingresos y gastos</h1>
          <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 shadow-sm transition hover:bg-black/5">
            <ArrowLeft className="h-3.5 w-3.5" />
            Productos
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <div className="w-52">
          <TextField label="Mes" type="month" value={month} max={today.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        </div>

        {error ? (
          <div role="alert" className="sticky top-3 z-20 rounded-2xl bg-white p-4 text-sm text-red-700 shadow-sm ring-1 ring-red-200">
            {error}
          </div>
        ) : null}
        <p role="status" className="min-h-5 text-sm font-semibold text-emerald-800">
          {message}
        </p>

        {!entries ? (
          <p className="text-sm text-neutral-600">{error ? 'No se pudieron cargar las cifras.' : 'Cargando…'}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Ingresos del mes" value={formatPrice(summary.income)} />
              <Stat label="Gastos del mes" value={formatPrice(summary.expense)} />
              <Stat label="Balance" value={formatPrice(summary.balance)} alert={summary.balance < 0} />
              <Stat label="Unidades vendidas" value={String(summary.units)} />
            </div>
            <Chart days={summary.days} />
          </>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <form
            className={`${card} space-y-3`}
            onSubmit={(e) =>
              save(
                e,
                {
                  kind: 'income',
                  date: sale.date,
                  productId: sale.productId,
                  quantity: Number(sale.quantity),
                  unitValue: sale.price.trim() ? pesos(sale.price) : null,
                  deductStock: sale.deductStock,
                  note: sale.note,
                },
                () => setSale(emptySale),
              )
            }
          >
            <h2 className="text-base font-bold text-neutral-900">Registrar venta</h2>
            <Field label="Producto">
              <select required className={field} value={sale.productId} onChange={(e) => setSale({ ...sale, productId: e.target.value })}>
                <option value="" disabled>
                  Elige uno
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {formatPrice(p.price)} · quedan {p.stock}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Unidades" type="number" required min={1} max={sale.deductStock && selected ? selected.stock : 1000} value={sale.quantity} onChange={(e) => setSale({ ...sale, quantity: e.target.value })} />
              <TextField label="Fecha" type="date" required max={today} value={sale.date} onChange={(e) => setSale({ ...sale, date: e.target.value })} />
            </div>
            <TextField label="Precio por unidad (vacío = el actual)" inputMode="numeric" pattern="[$ ]*[0-9.]*" title="Solo pesos, sin decimales" placeholder={selected ? String(selected.price) : ''} value={sale.price} onChange={(e) => setSale({ ...sale, price: e.target.value })} />
            <TextField label="Nota (opcional)" maxLength={120} value={sale.note} onChange={(e) => setSale({ ...sale, note: e.target.value })} />
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-neutral-800">
              <input type="checkbox" className="size-5 accent-el-strong" checked={sale.deductStock} onChange={(e) => setSale({ ...sale, deductStock: e.target.checked })} />
              Descontar del stock
            </label>
            <Button variant="primary" type="submit" disabled={busy}>
              Registrar venta
            </Button>
          </form>

          <form
            className={`${card} space-y-3`}
            onSubmit={(e) =>
              save(
                e,
                { kind: 'expense', date: expense.date, concept: expense.concept, category: expense.category, unitValue: pesos(expense.value) },
                () => setExpense(emptyExpense),
              )
            }
          >
            <h2 className="text-base font-bold text-neutral-900">Registrar gasto</h2>
            <TextField label="Concepto" required minLength={2} maxLength={120} placeholder="Ej. Bolsas de empaque" value={expense.concept} onChange={(e) => setExpense({ ...expense, concept: e.target.value })} />
            <Field label="Categoría">
              <select className={field} value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Valor ($)" required inputMode="numeric" pattern="[$ ]*[0-9.]*[1-9][0-9.]*" title="Solo pesos, sin decimales" value={expense.value} onChange={(e) => setExpense({ ...expense, value: e.target.value })} />
              <TextField label="Fecha" type="date" required max={today} value={expense.date} onChange={(e) => setExpense({ ...expense, date: e.target.value })} />
            </div>
            <Button variant="primary" type="submit" disabled={busy}>
              Registrar gasto
            </Button>
          </form>
        </div>

        <section className={card}>
          <h2 className="text-base font-bold text-neutral-900">Movimientos del mes</h2>
          {!entries?.length ? (
            <p className="mt-2 text-sm text-neutral-600">Aquí verás las ventas y gastos que registres.</p>
          ) : (
            <ul className="mt-2 divide-y divide-black/5">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-neutral-900">
                      {e.kind === 'income' ? `${e.quantity} × ${e.concept}` : e.concept}
                    </div>
                    <div className="text-xs text-neutral-600">
                      {e.date.split('-').reverse().join('/')} · {e.kind === 'income' ? 'Venta' : `Gasto, ${e.category}`}
                      {e.kind === 'income' && e.category ? ` · ${e.category}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className={`text-sm font-bold tabular-nums ${e.kind === 'income' ? 'text-emerald-800' : 'text-red-700'}`}>
                      {e.kind === 'income' ? '+' : '−'} {formatPrice(entryTotal(e))}
                    </span>
                    <Button variant="danger" className="px-3" disabled={busy} onClick={() => remove(e)} aria-label={`Eliminar ${e.concept}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
