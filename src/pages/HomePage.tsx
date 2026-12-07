import { Search, X, Sparkles, Shield, ShoppingBag } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getHeroImages,
  listCategories,
  listProducts,
  readCatalogCache,
  subscribeProducts,
  writeCatalogCache,
} from '../lib/products'
import type { Category, Product } from '../lib/types'
import {
  DEFAULT_CATEGORIES,
  getCategoryMeta,
  getProductCategory,
  sortProducts,
} from '../lib/categories'
import { ProductCard } from '../components/ProductCard'
import { CategoryBar } from '../components/CategoryBar'
import { Footer } from '../components/Footer'
import { Hero } from '../components/Hero'
import { Crown } from '../components/Crown'
import { Ticker } from '../components/Ticker'
import { FloatingWhatsApp } from '../components/FloatingWhatsApp'
import { useCart } from '../lib/cart'

export function HomePage() {
  const { openCart, totalCount } = useCart()
  const [cached] = useState(readCatalogCache)
  const [products, setProducts] = useState<Product[]>(cached?.products ?? [])
  const [categories, setCategories] = useState<Category[]>(cached?.categories ?? [])
  const [loading, setLoading] = useState(!cached)
  const [heroImages, setHeroImages] = useState<string[]>(cached?.hero ?? [])
  const [error, setError] = useState<string | null>(null)

  // Filtros activos
  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [query, setQuery] = useState('')

  async function loadData() {
    setError(null)
    try {
      const [prods, cats, hero] = await Promise.all([
        listProducts(),
        listCategories(),
        getHeroImages().catch(() => cached?.hero ?? []),
      ])
      setHeroImages(hero)
      // Si la BD tiene categorías dinámicas, úsalas; sino usa las por defecto
      const nextCategories =
        cats.length > 0 ? cats : DEFAULT_CATEGORIES.map((c, i) => ({ id: c.id, name: c.name, position: i + 1 }))
      setProducts(prods)
      setCategories(nextCategories)
      writeCatalogCache({ products: prods, categories: nextCategories, hero })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar productos')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
    const unsub = subscribeProducts(() => void loadData())
    return () => unsub()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Conteo de productos por categoría
  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of products) {
      const cat = getProductCategory(p)
      map[cat] = (map[cat] || 0) + 1
    }
    return map
  }, [products])

  // Filtrado y ordenamiento reactivo de productos (por modelo/categoría y referencia)
  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase()

    const filtered = products.filter((p) => {
      // 1. Filtro por categoría seleccionada
      if (activeCategory !== 'all') {
        const cat = getProductCategory(p)
        if (cat !== activeCategory) return false
      }

      // 2. Filtro de búsqueda por texto
      if (q) {
        const nameMatch = p.name.toLowerCase().includes(q)
        const descMatch = (p.description ?? '').toLowerCase().includes(q)
        if (!nameMatch && !descMatch) return false
      }

      return true
    })

    return sortProducts(filtered, categories)
  }, [products, categories, activeCategory, query])

  const activeCategoryMeta = useMemo(() => {
    if (activeCategory === 'all') return null
    return getCategoryMeta(activeCategory, categories)
  }, [activeCategory, categories])

  // Vista inicial: una muestra por categoría (primero lo disponible); el resto se abre por sección.
  const sections = useMemo(() => {
    const groups = new Map<string, Product[]>()
    for (const p of filteredProducts) {
      const id = getProductCategory(p)
      groups.set(id, [...(groups.get(id) ?? []), p])
    }
    return [...groups].map(([id, items]) => ({
      id,
      name: getCategoryMeta(id, categories).name,
      total: items.length,
      preview: [...items].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, 4),
    }))
  }, [filteredProducts, categories])

  const showSections = activeCategory === 'all' && !query.trim()

  function openSection(id: string) {
    setActiveCategory(id)
    document.getElementById('catalogo')?.scrollIntoView()
  }

  function renderGrid(items: Product[], priorityCount: number) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
        {items.map((p, idx) => (
          <div key={p.id} className="reveal grid">
            <div className="grid animate-enter" style={{ animationDelay: `${Math.min(idx, 7) * 50}ms` }}>
              <ProductCard product={p} priority={idx < priorityCount} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  function resetFilters() {
    setActiveCategory('all')
    setQuery('')
  }

  return (
    <div className="min-h-dvh bg-el-bg text-neutral-900 antialiased font-sans">
      {/* Cabecera limpia y enfocada al comprador (Sin botón de Admin intrusivo) */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-4 py-2.5 sm:px-6 md:flex-nowrap md:gap-4 md:py-3">
          {/* Logo y Nombre */}
          <Link to="/" onClick={resetFilters} className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
            <img
              src="/assets/logo-128.png"
              alt="Euphoria Lashes"
              className="h-9 w-9 shrink-0 rounded-full object-cover shadow-xs ring-2 ring-rose-200/80 transition-transform active:scale-95 sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <span className="block whitespace-nowrap text-[15px] font-bold tracking-tight text-neutral-900 font-serif-luxury sm:text-lg">
                Euphoria Lashes
              </span>
              <span className="hidden text-[11px] font-medium text-neutral-600 sm:block">
                Catálogo Exclusivo
              </span>
            </div>
          </Link>

          {/* Barra de búsqueda interactiva */}
          <div className="order-last w-full md:order-none md:flex-1 md:max-w-md">
            <label className="relative flex items-center rounded-xl bg-neutral-100/90 px-3 py-2 text-xs ring-1 ring-black/[0.04] transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-el-strong">
              <Search className="h-4 w-4 shrink-0 text-neutral-600" aria-hidden="true" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar modelo o referencia..."
                aria-label="Buscar modelo o referencia"
                className="w-full bg-transparent pl-2 text-base outline-none placeholder:text-neutral-600 md:text-xs"
                inputMode="search"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="rounded-full p-0.5 text-neutral-600 hover:bg-neutral-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </label>
          </div>

          {/* Acciones: Carrito y Panel Admin */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openCart}
              className="relative inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 shadow-xs transition hover:bg-neutral-50 active:scale-95 sm:px-3.5"
              aria-label="Abrir carrito"
            >
              <ShoppingBag className="h-4 w-4 text-el-strong" aria-hidden="true" />
              <span className="hidden sm:inline">Carrito</span>
              {totalCount > 0 && (
                <span key={totalCount} className="flex h-5 min-w-[20px] animate-pop items-center justify-center rounded-full bg-el-primary px-1 text-[10px] font-bold text-el-ink tabular-nums">
                  {totalCount}
                </span>
              )}
            </button>

            <Link
              to="/admin"
              aria-label="Panel Admin"
              title="Panel Admin"
              className="inline-flex items-center justify-center rounded-xl border border-black/10 bg-white p-2 text-neutral-900 shadow-xs transition hover:bg-neutral-50 active:scale-95"
            >
              <Shield className="h-4 w-4 text-neutral-900" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* La portada se oculta al buscar para que los resultados queden a la vista */}
      {!query && <Hero products={products} chosen={heroImages} />}
      <Ticker items={categories.filter((c) => countsByCategory[c.id]).map((c) => c.name)} />

      <main id="catalogo" className="mx-auto max-w-7xl scroll-mt-32 px-4 py-6 sm:px-6 sm:py-8">
        {/* FILA DE CATEGORÍAS EN TARJETAS PASTEL (Inspirada exactamente en la referencia) */}
        <section aria-label="Categorías de pestañas" className="mb-8">
          <CategoryBar
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            totalCount={products.length}
            countsByCategory={countsByCategory}
          />
        </section>

        {activeCategoryMeta && (
          <div key={activeCategory} className="mb-8 animate-enter text-center">
            <h2 className="text-2xl font-bold text-neutral-900 sm:text-3xl">{activeCategoryMeta.name}</h2>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-neutral-600 sm:text-sm">
              {activeCategoryMeta.description}
            </p>
          </div>
        )}

        {/* Feedback de filtros */}
        {(query || activeCategory !== 'all') && (
          <div className="mb-6 flex items-center justify-between rounded-xl bg-white/80 px-4 py-2 text-xs shadow-xs ring-1 ring-black/[0.04]">
            <div className="flex items-center gap-2 text-neutral-600">
              <Sparkles className="h-3.5 w-3.5 text-el-strong" />
              <span>
                Mostrando <strong>{filteredProducts.length}</strong> modelos
                {activeCategory !== 'all' && <span> en {activeCategoryMeta?.name}</span>}
              </span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="font-bold text-el-strong hover:underline"
            >
              Ver todos
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-2xl bg-white p-4 text-center text-xs text-red-600 shadow-xs ring-1 ring-red-200">
            {error}
          </div>
        )}

        {/* Loader skeleton */}
        {loading && (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] animate-pulse rounded-2xl bg-white/70 shadow-xs ring-1 ring-black/[0.04]"
              />
            ))}
          </div>
        )}

        {!loading && showSections && (
          <div className="space-y-16">
            {sections.map((section) => (
              <section key={section.id} aria-label={section.name}>
                <div className="reveal mb-6 flex flex-col items-center text-center">
                  <Crown onScroll className="w-24 text-el-strong" />
                  <h2 className="mt-2 text-2xl font-bold text-neutral-900 sm:text-3xl">{section.name}</h2>
                </div>
                {renderGrid(section.preview, 0)}
                {section.total > section.preview.length && (
                  <div className="mt-6 text-center">
                    <button
                      type="button"
                      onClick={() => openSection(section.id)}
                      className="inline-flex min-h-11 items-center rounded-full bg-el-primary px-6 text-sm font-bold text-el-ink transition duration-150 hover:bg-el-hover active:scale-[0.98]"
                    >
                      Ver los {section.total} modelos
                    </button>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {!loading && !showSections && filteredProducts.length > 0 && (
          <div key={activeCategory}>{renderGrid(filteredProducts, 4)}</div>
        )}

        {/* Sin resultados */}
        {!loading && filteredProducts.length === 0 && (
          <div className="rounded-2xl bg-white p-12 text-center shadow-xs ring-1 ring-black/[0.04]">
            <h3 className="text-sm font-bold text-neutral-900">No encontramos modelos con estos filtros</h3>
            <p className="mt-1 text-xs text-neutral-600">Prueba cambiando la categoría o limpiando la búsqueda.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-xl bg-el-primary px-4 py-2 text-xs font-bold text-el-ink shadow-xs transition hover:bg-el-hover active:scale-95"
            >
              Restablecer catálogo
            </button>
          </div>
        )}
      </main>

      {/* Footer sin la sección de administración */}
      <Footer categories={categories} onSelectCategory={setActiveCategory} />

      {/* Botón flotante de Carrito */}
      {totalCount > 0 && (
        <aside className="fixed bottom-20 right-6 z-40 animate-enter">
          <button
            type="button"
            onClick={openCart}
            className="flex items-center gap-2 rounded-full bg-el-primary px-4 py-2.5 text-xs font-bold text-el-ink shadow-lg shadow-rose-900/10 transition-all hover:bg-el-hover hover:scale-105 active:scale-95"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Ver Carrito ({totalCount})</span>
          </button>
        </aside>
      )}

      {/* Botón flotante de WhatsApp */}
      <FloatingWhatsApp />
    </div>
  )
}
