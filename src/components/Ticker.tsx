/** Cinta con lo que vende la tienda. Se pausa al pasar el cursor. */
export function Ticker({ items }: { items: string[] }) {
  if (!items.length) return null
  // Cada mitad debe ser más ancha que la pantalla para que el bucle no deje huecos.
  const half = Array.from({ length: Math.ceil(12 / items.length) }, () => items).flat()

  return (
    <div className="relative flex items-center overflow-hidden bg-el-blush text-el-ink">
      <div className="marquee flex w-max shrink-0 py-4">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">
            {half.map((name, i) => (
              <li key={i} className="flex items-center gap-6 whitespace-nowrap pr-6 font-serif text-xl sm:text-2xl">
                {name}
                <span className="h-1.5 w-1.5 rounded-full bg-el-strong" aria-hidden="true" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}
