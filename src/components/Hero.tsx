import { MessageCircle } from 'lucide-react'
import { productImageSrc } from '../lib/imageUrl'
import { getProductCategory } from '../lib/categories'
import type { Product } from '../lib/types'
import { getWhatsAppUrl } from '../lib/whatsapp'

/** Hasta tres fotos de productos disponibles, procurando categorías distintas. */
function heroPhotos(products: Product[]): string[] {
  const available = products.filter((p) => p.stock > 0 && p.images[0])
  const onePerCategory = [...new Map(available.map((p) => [getProductCategory(p), p])).values()]
  return [...new Set([...onePerCategory, ...available])]
    .slice(0, 3)
    .map((p) => productImageSrc(p.images[0], 600) ?? '')
}

const circle = 'absolute overflow-hidden rounded-full border-4 border-white bg-white shadow-xl'

export function Hero({ products }: { products: Product[] }) {
  const [main, second, third] = heroPhotos(products)

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-8 overflow-hidden px-4 py-8 sm:px-6 md:grid-cols-2 md:py-14">
      <div className="flex flex-col items-center text-center md:items-start md:text-left">
        <span className="animate-enter text-[11px] font-bold uppercase tracking-widest text-[#ba4f78]">
          Catálogo exclusivo
        </span>
        <h1 className="mt-3 animate-enter text-4xl font-bold leading-[1.05] text-neutral-900 [animation-delay:150ms] sm:text-6xl">
          Nuestras pestañas
        </h1>
        <svg viewBox="0 0 220 24" fill="none" aria-hidden="true" className="mt-2 w-44 text-[#ba4f78]">
          <path className="draw" pathLength={1} d="M4 6C60 24 160 24 216 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <p className="mt-4 max-w-md animate-enter text-sm leading-relaxed text-neutral-600 [animation-delay:300ms] sm:text-base">
          Selecciona tu modelo favorito y haz tu pedido directo a nuestro WhatsApp con disponibilidad inmediata.
        </p>
        <div className="mt-6 flex animate-enter flex-wrap justify-center gap-3 [animation-delay:450ms]">
          <a
            href="#catalogo"
            className="inline-flex min-h-11 items-center rounded-full bg-[#ba4f78] px-6 text-sm font-bold text-white shadow-md transition duration-150 hover:bg-[#9e3660] active:scale-[0.98]"
          >
            Ver catálogo
          </a>
          <a
            href={getWhatsAppUrl('Hola! Deseo hacer un pedido')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-black/10 bg-white px-6 text-sm font-bold text-neutral-800 shadow-xs transition duration-150 hover:bg-neutral-50 active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4 text-[#25D366]" aria-hidden="true" />
            Pedir por WhatsApp
          </a>
        </div>
      </div>

      <div className="parallax-away" aria-hidden="true">
        <div className="relative mx-auto aspect-square w-full max-w-[280px] animate-enter [animation-delay:250ms] sm:max-w-md">
          <div className="spin-slow absolute inset-1 rounded-full border-2 border-dashed border-[#ba4f78]/35" />
          <div className={`${circle} inset-[9%]`}>
            <img src={main || '/assets/logo-128.png'} alt="" className="h-full w-full object-cover" fetchPriority="high" />
          </div>
          {second ? (
            <div className={`${circle} float right-0 top-0 size-[30%] [animation-delay:-4s]`}>
              <img src={second} alt="" className="h-full w-full object-cover" />
            </div>
          ) : null}
          {third ? (
            <div className={`${circle} float bottom-1 left-0 size-[34%] [animation-delay:-2s]`}>
              <img src={third} alt="" className="h-full w-full object-cover" />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
