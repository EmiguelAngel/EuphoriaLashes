import { Sparkles } from 'lucide-react'

/** Cinta con lo que vende la tienda. Se pausa al pasar el cursor o con la casilla. */
export function Ticker({ items }: { items: string[] }) {
  if (!items.length) return null
  // Cada mitad debe ser más ancha que la pantalla para que el bucle no deje huecos.
  const half = Array.from({ length: Math.ceil(12 / items.length) }, () => items).flat()

  return (
    <div className="relative flex items-center overflow-hidden bg-[#9e3660] text-white">
      <div className="marquee flex w-max shrink-0 py-4">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">
            {half.map((name, i) => (
              <li key={i} className="flex items-center gap-6 whitespace-nowrap pr-6 font-serif text-xl sm:text-2xl">
                {name}
                <Sparkles className="flutter h-5 w-5 text-rose-200" aria-hidden="true" />
              </li>
            ))}
          </ul>
        ))}
      </div>
      <label className="absolute inset-y-0 right-0 flex cursor-pointer items-center bg-[#9e3660] px-3 text-[11px] font-bold">
        <input id="pausa" type="checkbox" className="peer sr-only" />
        <span className="rounded-full border border-white/40 px-2.5 py-1 peer-checked:bg-white peer-checked:text-[#9e3660] peer-focus-visible:ring-2 peer-focus-visible:ring-white">
          Pausa
        </span>
      </label>
    </div>
  )
}
