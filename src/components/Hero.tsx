import { MessageCircle } from 'lucide-react'
import { Crown } from './Crown'
import { productImageSrc } from '../lib/imageUrl'
import { getProductCategory } from '../lib/categories'
import type { Product } from '../lib/types'
import { getWhatsAppUrl } from '../lib/whatsapp'

/** Las fotos elegidas en el admin; los huecos se llenan con productos disponibles de categorías distintas. */
function heroPhotos(products: Product[], chosen: string[]): (string | null)[] {
  const available = products.filter((p) => p.stock > 0 && p.images[0])
  const onePerCategory = [...new Map(available.map((p) => [getProductCategory(p), p])).values()]
  const auto = [...new Set([...onePerCategory, ...available].map((p) => p.images[0]))].filter(
    (url) => !chosen.includes(url),
  )
  return [0, 1, 2].map((i) => productImageSrc(chosen[i] || auto.shift(), 600))
}

const circle = 'absolute overflow-hidden rounded-full border-4 border-white bg-white shadow-xl'

export function Hero({ products, chosen }: { products: Product[]; chosen: string[] }) {
  const [main, second, third] = heroPhotos(products, chosen)

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-8 overflow-hidden px-4 py-8 sm:px-6 md:grid-cols-2 md:py-14">
      <div className="flex flex-col items-center text-center md:items-start md:text-left">
        <Crown className="w-40 animate-enter text-el-strong" />
        <h1 className="mt-3 animate-enter text-4xl font-bold leading-[1.05] text-neutral-900 [animation-delay:150ms] sm:text-6xl">
          Nuestros productos
        </h1>
        <p className="mt-4 max-w-md animate-enter text-sm leading-relaxed text-neutral-600 [animation-delay:300ms] sm:text-base">
          Selecciona tu modelo favorito y haz tu pedido directo a nuestro WhatsApp con disponibilidad inmediata.
        </p>
        <div className="mt-6 flex animate-enter flex-wrap justify-center gap-3 [animation-delay:450ms]">
          <a
            href="#catalogo"
            className="inline-flex min-h-11 items-center rounded-full bg-el-primary px-6 text-sm font-bold text-el-ink shadow-md transition duration-150 hover:bg-el-hover active:scale-[0.98]"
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
          <div className="spin-slow absolute inset-1 rounded-full border-2 border-dashed border-el-strong/35" />
          <div className={`${circle} inset-[9%]`}>
            {main ? <img src={main} alt="" className="h-full w-full object-cover" fetchPriority="high" /> : null}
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
