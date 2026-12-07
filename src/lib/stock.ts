import type { CartItem } from './cart'
import type { Product } from './types'

/** Con estas unidades o menos se avisa que quedan pocas. */
export const LOW_STOCK = 3

/** Ajusta el carrito al catálogo actual: quita agotados o borrados y limita cantidades. */
export function reconcileCart(items: CartItem[], products: Product[]): CartItem[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  return items.flatMap(({ product, quantity }) => {
    const current = byId.get(product.id)
    return current && current.stock > 0 ? [{ product: current, quantity: Math.min(quantity, current.stock) }] : []
  })
}
