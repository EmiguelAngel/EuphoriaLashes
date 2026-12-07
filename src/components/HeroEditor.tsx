import { useEffect, useState } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'
import { productImageSrc } from '../lib/imageUrl'
import { getHeroImages, saveHeroImages } from '../lib/products'
import type { Product } from '../lib/types'
import { uploadProductImage } from '../lib/upload'

const SLOTS = ['Círculo grande', 'Círculo de arriba', 'Círculo de abajo']

/** Elige las tres fotos de la portada. Un círculo vacío se llena solo con un producto disponible. */
export function HeroEditor({ products, onClose }: { products: Product[]; onClose: () => void }) {
  const [images, setImages] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const withPhoto = products.filter((p) => p.images[0])

  useEffect(() => {
    getHeroImages()
      .then((saved) => setImages(SLOTS.map((_, i) => saved[i] ?? '')))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudo cargar la portada'))
  }, [])

  const setSlot = (index: number, url: string) =>
    setImages((list) => list && list.map((current, i) => (i === index ? url : current)))

  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      title="Fotos de la portada"
      onClose={() => !busy && onClose()}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={busy || !images}
            onClick={() =>
              void run(async () => {
                await saveHeroImages(images ?? [])
                onClose()
              })
            }
          >
            {busy ? 'Un momento…' : 'Guardar'}
          </Button>
        </div>
      }
    >
      {error ? (
        <p role="alert" className="mb-3 text-xs text-red-700">
          {error}
        </p>
      ) : null}
      {!images ? (
        <p className="text-xs text-neutral-600">{error ? 'Cierra e inténtalo de nuevo.' : 'Cargando…'}</p>
      ) : (
        <ul className="space-y-4">
          {SLOTS.map((label, i) => {
            const src = productImageSrc(images[i], 160)
            return (
              <li key={label} className="flex items-start gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-el-bg text-[10px] text-neutral-600 ring-1 ring-black/10">
                  {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : 'Auto'}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-xs font-bold text-neutral-800">{label}</div>
                  <select
                    aria-label={`Producto para ${label}`}
                    value={withPhoto.some((p) => p.images[0] === images[i]) ? images[i] : ''}
                    onChange={(e) => setSlot(i, e.target.value)}
                    className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">{images[i] ? 'Foto subida / automática' : 'Automática'}</option>
                    {withPhoto.map((p) => (
                      <option key={p.id} value={p.images[0]}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <input
                      type="file"
                      aria-label={`Subir foto para ${label}`}
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      disabled={busy}
                      className="min-w-0 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-el-primary file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-el-ink"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ''
                        if (file) void run(async () => setSlot(i, await uploadProductImage(file)))
                      }}
                    />
                    {images[i] ? (
                      <button type="button" className="font-bold text-el-strong hover:underline" onClick={() => setSlot(i, '')}>
                        Quitar
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}
