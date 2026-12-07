/** Corona de lazos de Sabor Divino: se dibuja al cargar, o al hacer scroll con `onScroll`. */
export function Crown({ className = '', onScroll = false }: { className?: string; onScroll?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 70" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={className}>
      <path
        pathLength={1}
        className={onScroll ? 'draw-scroll' : 'draw'}
        d="M34 66 22 30C10 20 12 8 22 10s8 18 16 30c10 12 24-6 24-22S50 2 52 14s16 30 32 30S106 14 100 6 88 10 94 24s24 24 36 18 22-24 20-34-14-4-10 8 14 26 24 22 16-20 24-24 10 8-2 16l-14 36"
      />
    </svg>
  )
}
