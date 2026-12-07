// node --test scripts/stock.test.mjs  (Node 22.18+ lee TypeScript directamente)
import test from 'node:test'
import assert from 'node:assert/strict'
import { reconcileCart } from '../src/lib/stock.ts'

test('quita agotados y borrados, limita cantidad y refresca datos', () => {
  const item = (id, quantity) => ({ product: { id, stock: 9, price: 1 }, quantity })
  const result = reconcileCart(
    [item('a', 5), item('b', 1), item('c', 1)],
    [{ id: 'a', stock: 2, price: 7 }, { id: 'b', stock: 0, price: 1 }],
  )
  assert.deepEqual(result, [{ product: { id: 'a', stock: 2, price: 7 }, quantity: 2 }])
})
