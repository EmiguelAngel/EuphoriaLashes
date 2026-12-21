// Copos de nieve decorativos: solo transform, sin eventos y ocultos con "reducir movimiento".
const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37 + 11) % 100, // %
  size: 4 + ((i * 5) % 7), // px
  duration: 14 + ((i * 7) % 12), // s
  delay: -((i * 3.7) % 20), // s, negativo: ya van cayendo al cargar
  drift: ((i % 2 ? 1 : -1) * (20 + ((i * 11) % 50))), // px
  opacity: 0.45 + ((i * 13) % 40) / 100,
}))

export function Snow() {
  return (
    <div aria-hidden="true" className="snow pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`snowflake absolute -top-4 rounded-full bg-[#eebfd0] ring-1 ring-white/80 ${i >= 16 ? 'max-sm:hidden' : ''}`}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  )
}
