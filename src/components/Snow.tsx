// Copos de nieve decorativos: solo transform, sin eventos y ocultos con "reducir movimiento".
const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100, // %
  size: 12 + ((i * 5) % 11), // px
  duration: 16 + ((i * 7) % 12), // s
  delay: -((i * 3.7) % 24), // s, negativo: ya van cayendo al cargar
  drift: (i % 2 ? 1 : -1) * (20 + ((i * 11) % 50)), // px
  spin: (i % 3 ? 1 : -1) * (120 + ((i * 29) % 240)), // grados durante la caída
  opacity: 0.55 + ((i * 13) % 35) / 100,
}))

/** Un brazo con tres pares de ramas; seis brazos giran 60° cada uno. */
const ARM = 'M0 0V-44M0-13L-8-21M0-13L8-21M0-25L-11-36M0-25L11-36M0-35L-6-41M0-35L6-41'

export function Snow() {
  return (
    <div aria-hidden="true" className="snow pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <svg width="0" height="0" className="absolute">
        <symbol id="snowflake" viewBox="-50 -50 100 100">
          <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <path key={angle} d={ARM} transform={`rotate(${angle})`} />
            ))}
          </g>
        </symbol>
      </svg>
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`snowflake absolute -top-8 text-[#dd9bb4] ${i >= 15 ? 'max-sm:hidden' : ''}`}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
            ['--spin' as string]: `${f.spin}deg`,
          }}
        >
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <use href="#snowflake" />
          </svg>
        </span>
      ))}
    </div>
  )
}
