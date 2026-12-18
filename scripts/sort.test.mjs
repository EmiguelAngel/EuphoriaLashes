import test from 'node:test'
import assert from 'node:assert/strict'
import { sortProducts } from '../src/lib/categories.ts'

const p = (n, category) => ({ id: String(n), name: `Euphoria Ref. ${n}`, category, created_at: '2026-01-01' })
const list = [p(25, 'libros'), p(2, 'tablas'), p(13, 'tablas'), p(12, 'libros'), p(1, 'libros'), p(100, 'tablas')]
const cats = [{ id: 'libros', name: 'Libros' }, { id: 'tablas', name: 'Tablas' }]
const refs = (items) => items.map((x) => x.name.replace('Euphoria Ref. ', '')).join(',')

test('sin agrupar, el orden es solo por número de referencia', () => {
  assert.equal(refs(sortProducts(list, cats, false)), '1,2,12,13,25,100')
})
test('agrupando por categoría se conserva el comportamiento anterior', () => {
  assert.equal(refs(sortProducts(list, cats)), '1,12,25,2,13,100')
})
