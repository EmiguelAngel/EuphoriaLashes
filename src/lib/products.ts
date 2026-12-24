import type { Category, CategoryInsert, CategoryUpdate, Product, ProductInsert, ProductUpdate } from './types'
import { api, API_URL } from './api'
import { getAdminToken } from './auth'

function authHeaders(): Record<string, string> {
  const token = getAdminToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function ensureGallery(p: Product): Product {
  const imgs = p.images?.length ? p.images : p.image_url ? [p.image_url] : []
  return { ...p, images: imgs, image_url: imgs[0] ?? null }
}

/** `all` (solo admin) incluye los productos desactivados; la tienda solo recibe los activos. */
export async function listProducts(params?: { search?: string; all?: boolean }) {
  const search = params?.search?.trim()
  const qs = new URLSearchParams()
  if (search) qs.set('search', search)
  if (params?.all) qs.set('all', '1')
  const data = await api<Product[]>(`/api/products${qs.size ? `?${qs}` : ''}`, {
    headers: params?.all ? authHeaders() : undefined,
  })
  return data.map(ensureGallery)
}

export async function getProduct(id: string) {
  const p = await api<Product>(`/api/products/${encodeURIComponent(id)}`, { headers: authHeaders() })
  return ensureGallery(p)
}

export async function createProduct(input: ProductInsert) {
  return await api<Product>('/api/products', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  })
}

export async function updateProduct(id: string, patch: ProductUpdate) {
  return await api<Product>(`/api/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(patch),
  })
}

export async function adjustStock(id: string, delta: number) {
  const p = await api<Product>(`/api/products/${encodeURIComponent(id)}/stock`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ delta }),
  })
  return ensureGallery(p)
}

export async function deleteProduct(id: string) {
  await api<void>(`/api/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
}

/* --- Copia local del catálogo: Render gratuito puede tardar en despertar --- */

const CATALOG_KEY = 'el_catalog_v1'

export type Catalog = { products: Product[]; categories: Category[]; hero?: string[] }

export function readCatalogCache(): Catalog | null {
  try {
    const data = JSON.parse(localStorage.getItem(CATALOG_KEY) ?? 'null') as Catalog | null
    return data && Array.isArray(data.products) && Array.isArray(data.categories) ? data : null
  } catch {
    return null
  }
}

export function writeCatalogCache(catalog: Catalog) {
  try {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog))
  } catch {
    // sin espacio o modo privado: se sigue sin copia
  }
}

/* --- Fotos de la portada --- */

export async function getHeroImages(): Promise<string[]> {
  return (await api<{ images: string[] }>('/api/hero')).images
}

export async function saveHeroImages(images: string[]): Promise<void> {
  await api('/api/hero', { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ images }) })
}

/* --- Categorías dinámicas --- */

export async function listCategories(): Promise<Category[]> {
  try {
    return await api<Category[]>('/api/categories')
  } catch {
    return []
  }
}

export async function createCategory(input: CategoryInsert): Promise<Category> {
  return await api<Category>('/api/categories', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  })
}

export async function updateCategory(id: string, patch: CategoryUpdate): Promise<Category> {
  return await api<Category>(`/api/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(patch),
  })
}

export async function deleteCategory(id: string): Promise<void> {
  await api<void>(`/api/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
}

export function subscribeProducts(onChange: () => void) {
  if (!import.meta.env.DEV) return () => {}

  let cancelled = false
  let disconnect = () => {}
  void import('socket.io-client').then(({ io }) => {
    if (cancelled) return
    const socket = io(API_URL, { transports: ['websocket'] })
    socket.on('connect_error', () => {})
    socket.on('products:changed', () => onChange())
    disconnect = () => socket.disconnect()
  })
  return () => {
    cancelled = true
    disconnect()
  }
}
