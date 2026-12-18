// node --test scripts/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../src/lib/finance.ts'

test('suma ingresos, gastos y unidades por mes y por día', () => {
  const entry = (kind, date, quantity, unitValue, paymentMethod = null) => ({ kind, date, quantity, unitValue, paymentMethod })
  const s = summarize(
    [entry('income', '2026-02-03', 2, 18000, 'efectivo'), entry('income', '2026-02-04', 1, 10000, 'transferencia'), entry('income', '2026-02-05', 1, 5000), entry('expense', '2026-02-03', 1, 50000, 'efectivo')],
    '2026-02',
  )
  assert.deepEqual(s.byMethod, { efectivo: 36000, transferencia: 10000 })
  assert.deepEqual([s.income, s.expense, s.balance, s.units, s.days.length], [51000, 50000, 1000, 4, 28])
  assert.deepEqual(s.days[2], { income: 36000, expense: 50000 })
})
