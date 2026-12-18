// node --test scripts/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../src/lib/finance.ts'

test('suma ingresos, gastos y unidades por mes y por día', () => {
  const entry = (kind, date, quantity, unitValue) => ({ kind, date, quantity, unitValue })
  const s = summarize([entry('income', '2026-02-03', 2, 18000), entry('expense', '2026-02-03', 1, 50000)], '2026-02')
  assert.deepEqual([s.income, s.expense, s.balance, s.units, s.days.length], [36000, 50000, -14000, 2, 28])
  assert.deepEqual(s.days[2], { income: 36000, expense: 50000 })
})
