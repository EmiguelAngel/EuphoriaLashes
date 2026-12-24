import http from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import compression from 'compression'
import helmet from 'helmet'
import bcrypt from 'bcrypt'
import { Server } from 'socket.io'
import { z } from 'zod'
import { v2 as cloudinary } from 'cloudinary'
import { pool } from './db.mjs'

const PORT = Number(process.env.PORT || 5174)
const AUTH_SECRET = String(process.env.AUTH_SECRET || 'euphoria-dev-secret-change-me')
const TOKEN_TTL_SECONDS = 60 * 60 * 12
const CLOUDINARY_UPLOAD_FOLDER = String(process.env.CLOUDINARY_UPLOAD_FOLDER || 'euphoria-lashes').trim()
const hasCloudinaryUrl = Boolean(String(process.env.CLOUDINARY_URL || '').trim())
const hasCloudinaryNamedCreds =
  Boolean(String(process.env.CLOUDINARY_CLOUD_NAME || '').trim()) &&
  Boolean(String(process.env.CLOUDINARY_API_KEY || '').trim()) &&
  Boolean(String(process.env.CLOUDINARY_API_SECRET || '').trim())
const hasCloudinaryConfig = hasCloudinaryUrl || hasCloudinaryNamedCreds
if (hasCloudinaryConfig) {
  if (hasCloudinaryNamedCreds) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    })
  } else {
    cloudinary.config({
      cloudinary_url: process.env.CLOUDINARY_URL,
      secure: true,
    })
  }
}

const app = express()
app.set('trust proxy', true)
app.use(helmet())
app.use(compression())
app.use(cors({ origin: true }))
app.use(express.json({ limit: '1mb' }))

const loginSchema = z.object({
  email: z.string().trim().transform((s) => s.toLowerCase()).pipe(z.string().email()),
  password: z.string().min(1),
})

const ProductSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  price: z.number(),
  stock: z.number().int().nonnegative(),
  image_url: z.string().nullable().optional(),
  images: z.array(z.string()).optional(),
  active: z.boolean().optional(),
})

const CategorySchema = z.object({
  name: z.string().trim().min(1),
  icon: z.string().optional(),
  color: z.string().optional(),
  position: z.number().int().optional(),
})

function parseImagesFromRow(row) {
  const raw = row.images
  if (raw == null) return []
  if (Array.isArray(raw)) return raw.filter((x) => typeof x === 'string' && x.trim())
  return []
}

function normalizeImagesPayload(body) {
  let imgs = []
  if (Array.isArray(body.images) && body.images.length) {
    imgs = body.images.map((x) => String(x).trim()).filter(Boolean)
  }
  if (!imgs.length && body.image_url != null && String(body.image_url).trim()) {
    imgs = [String(body.image_url).trim()]
  }
  const image_url = imgs[0] ?? null
  return { images: imgs, image_url }
}

function applyGalleryPatch(patch) {
  const hasImages = Object.prototype.hasOwnProperty.call(patch, 'images')
  const hasUrl = Object.prototype.hasOwnProperty.call(patch, 'image_url')
  if (!hasImages && !hasUrl) return patch
  const next = { ...patch }
  if (hasImages && Array.isArray(next.images)) {
    const imgs = next.images.map((x) => String(x).trim()).filter(Boolean)
    next.images = imgs
    next.image_url = imgs[0] ?? null
    return next
  }
  if (hasUrl) {
    if (next.image_url == null || String(next.image_url).trim() === '') {
      next.images = []
      next.image_url = null
    } else {
      const u = String(next.image_url).trim()
      next.images = [u]
      next.image_url = u
    }
  }
  return next
}

const allowedUploadMimes = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (allowedUploadMimes.has(file.mimetype)) cb(null, true)
    else cb(new Error('Solo se permiten imágenes JPG, PNG, WEBP o GIF'))
  },
})

function uploadBufferToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: CLOUDINARY_UPLOAD_FOLDER,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error)
        if (!result?.secure_url) return reject(new Error('Cloudinary no devolvió secure_url'))
        return resolve(result.secure_url)
      },
    )
    uploadStream.end(file.buffer)
  })
}

function mapProduct(row) {
  let images = parseImagesFromRow(row)
  if (!images.length && row.image_url && String(row.image_url).trim()) {
    images = [String(row.image_url).trim()]
  }
  const image_url = images[0] ?? null
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category ?? null,
    price: Number(row.price),
    stock: row.stock,
    image_url,
    images,
    active: row.active !== false,
    created_at: row.created_at,
  }
}

const server = http.createServer(app)
const io = new Server(server, { cors: { origin: true } })

let cachedProducts = null

// Un producto agotado se oculta solo de la tienda; el admin lo vuelve a activar cuando repone.
const productsReady = pool
  .query('alter table public.products add column if not exists active boolean not null default true')
  .then(() => pool.query('update public.products set active = false where stock <= 0 and active'))
  .catch((e) => console.error('No se pudo preparar products.active:', e.message))

function isAdminRequest(req) {
  const raw = req.headers.authorization
  return !!raw && raw.startsWith('Bearer ') && isValidToken(raw.slice('Bearer '.length).trim())
}

function broadcastProductsChanged() {
  cachedProducts = null
  io.emit('products:changed')
}

function signPayload(payloadB64) {
  return createHmac('sha256', AUTH_SECRET).update(payloadB64).digest('base64url')
}

function createAuthToken(subjectEmail) {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS
  const payloadB64 = Buffer.from(JSON.stringify({ sub: subjectEmail, exp }), 'utf8').toString('base64url')
  const signature = signPayload(payloadB64)
  return `${payloadB64}.${signature}`
}

function isValidToken(token) {
  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [payloadB64, signature] = parts
  const expected = signPayload(payloadB64)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  if (!timingSafeEqual(a, b)) return false
  try {
    const raw = Buffer.from(payloadB64, 'base64url').toString('utf8')
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return false
    if (typeof parsed.exp !== 'number') return false
    if (typeof parsed.sub !== 'string' || !parsed.sub.trim()) return false
    return parsed.exp > Math.floor(Date.now() / 1000)
  } catch {
    return false
  }
}

function requireAdmin(req, res, next) {
  const raw = req.headers.authorization
  if (!raw || !raw.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No autorizado' })
  }
  const token = raw.slice('Bearer '.length).trim()
  if (!isValidToken(token)) {
    return res.status(401).json({ error: 'Sesión inválida o expirada' })
  }
  next()
}

app.get('/api/health', (_req, res) => res.json({ ok: true }))

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Correo o contraseña inválidos' })
  const { email, password } = parsed.data

  try {
    const { rows } = await pool.query(
      'select id, email, password_hash from public.admin_users where lower(email) = lower($1) limit 1',
      [email],
    )
    const row = rows[0]
    if (!row) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' })
    const ok = await bcrypt.compare(password, row.password_hash)
    if (!ok) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' })
    return res.json({ token: createAuthToken(row.email) })
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : 'Error de servidor' })
  }
})

app.get('/api/auth/verify', requireAdmin, (_req, res) => {
  res.json({ ok: true })
})

app.post('/api/upload', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Error al subir'
      return res.status(400).json({ error: msg })
    }
    if (!req.file) return res.status(400).json({ error: 'Falta el archivo' })
    if (!hasCloudinaryConfig) {
      return res.status(500).json({
        error:
          'Cloudinary no está configurado. Define CLOUDINARY_URL o CLOUDINARY_CLOUD_NAME/CLOUDINARY_API_KEY/CLOUDINARY_API_SECRET.',
      })
    }
    uploadBufferToCloudinary(req.file)
      .then((url) => res.json({ url }))
      .catch((uploadErr) => {
        const msg = uploadErr instanceof Error ? uploadErr.message : 'Error subiendo a Cloudinary'
        res.status(502).json({ error: msg })
      })
  })
})

app.get('/api/products', async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  // El admin pide ?all=1 para ver también los desactivados; la tienda solo los activos.
  const all = req.query.all === '1' && isAdminRequest(req)
  if (!search && !all && cachedProducts) {
    return res.json(cachedProducts)
  }

  try {
    await productsReady
    const where = [all ? '' : 'active', search ? 'name ilike $1' : ''].filter(Boolean).join(' and ')
    const { rows } = await pool.query(
      `select * from public.products${where ? ` where ${where}` : ''} order by created_at desc`,
      search ? [`%${search}%`] : [],
    )
    const results = rows.map(mapProduct)
    if (!search && !all) cachedProducts = results
    res.json(results)
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.get('/api/products/:id', async (req, res) => {
  const id = req.params.id
  try {
    await productsReady
    const { rows } = await pool.query('select * from public.products where id = $1', [id])
    if (!rows[0] || (rows[0].active === false && !isAdminRequest(req))) return res.status(404).json({ error: 'Not found' })
    res.json(mapProduct(rows[0]))
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.post('/api/products', requireAdmin, async (req, res) => {
  const parsed = ProductSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() })
  const p = parsed.data
  const { images, image_url } = normalizeImagesPayload(p)
  try {
    const { rows } = await pool.query(
      'insert into public.products (name, description, category, price, stock, image_url, images, active) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8) returning *',
      [p.name, p.description ?? null, p.category ?? null, p.price, p.stock, image_url, JSON.stringify(images), p.stock > 0 && p.active !== false],
    )
    broadcastProductsChanged()
    res.status(201).json(mapProduct(rows[0]))
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.patch('/api/products/:id', requireAdmin, async (req, res) => {
  const id = req.params.id
  const parsed = ProductSchema.partial().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() })

  const patch = applyGalleryPatch(parsed.data)
  if (patch.stock === 0) patch.active = false
  const activating = patch.active === true && patch.stock === undefined
  const fields = []
  const values = []
  let i = 1
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'images') {
      fields.push(`images = $${i++}::jsonb`)
      values.push(JSON.stringify(Array.isArray(v) ? v : []))
      continue
    }
    fields.push(`${k} = $${i++}`)
    values.push(v ?? null)
  }
  if (fields.length === 0) return res.status(400).json({ error: 'Empty patch' })
  values.push(id)

  try {
    const { rows } = await pool.query(
      `update public.products set ${fields.join(', ')} where id = $${i}${activating ? ' and stock > 0' : ''} returning *`,
      values,
    )
    if (!rows[0]) {
      return activating
        ? res.status(409).json({ error: 'Agrega stock antes de activar el producto' })
        : res.status(404).json({ error: 'Not found' })
    }
    broadcastProductsChanged()
    res.json(mapProduct(rows[0]))
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

// Suma o resta en una sola sentencia: dos ventas simultáneas no se pisan y el stock no baja de 0.
app.post('/api/products/:id/stock', requireAdmin, async (req, res) => {
  const parsed = z.object({ delta: z.number().int().min(-10000).max(10000) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Cantidad inválida' })
  try {
    const { rows } = await pool.query(
      'update public.products set stock = stock + $2, active = active and stock + $2 > 0 where id = $1 and stock + $2 >= 0 returning *',
      [req.params.id, parsed.data.delta],
    )
    if (!rows[0]) return res.status(409).json({ error: 'No hay stock suficiente o el producto ya no existe' })
    broadcastProductsChanged()
    res.json(mapProduct(rows[0]))
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  const id = req.params.id
  try {
    await pool.query('delete from public.products where id = $1', [id])
    broadcastProductsChanged()
    res.status(204).end()
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

// Fotos de la portada elegidas por el admin ('' = automática).
// RLS activo: si la BD es Supabase, la tabla no queda expuesta por su API pública; el dueño no se ve afectado.
const settingsReady = pool
  .query('create table if not exists public.site_settings (key text primary key, value jsonb not null)')
  .then(() => pool.query('alter table public.site_settings enable row level security'))
  .catch((e) => console.error('No se pudo preparar site_settings:', e.message))

const HeroSchema = z.object({
  images: z.array(z.union([z.literal(''), z.string().max(2000).regex(/^(https?:\/\/|\/uploads\/)/)])).length(3),
})

app.get('/api/hero', async (_req, res) => {
  try {
    await settingsReady
    const { rows } = await pool.query("select value from public.site_settings where key = 'hero'")
    res.json({ images: rows[0]?.value ?? [] })
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.put('/api/hero', requireAdmin, async (req, res) => {
  const parsed = HeroSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Fotos de portada inválidas' })
  try {
    await settingsReady
    await pool.query(
      "insert into public.site_settings (key, value) values ('hero', $1::jsonb) on conflict (key) do update set value = excluded.value",
      [JSON.stringify(parsed.data.images)],
    )
    res.json(parsed.data)
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

// Ingresos y gastos. En una venta, category guarda la nota.
const financesReady = pool
  .query(
    `create table if not exists public.finances (
      id uuid primary key default gen_random_uuid(),
      kind text not null check (kind in ('income','expense')),
      date date not null,
      concept text not null,
      category text not null default '',
      product_id uuid references public.products(id) on delete set null,
      quantity integer not null default 1 check (quantity > 0),
      unit_value numeric not null check (unit_value >= 0),
      stock_deducted boolean not null default false,
      created_at timestamptz not null default now()
    )`,
  )
  .then(() => pool.query('alter table public.finances add column if not exists payment_method text'))
  .then(() => pool.query('alter table public.finances enable row level security'))
  .catch((e) => console.error('No se pudo preparar finances:', e.message))

const isoDate = z.string().regex(/^20\d\d-\d\d-\d\d$/).refine((d) => {
  const t = Date.parse(`${d}T00:00:00Z`)
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d)
})
const money = z.number().int().nonnegative().max(1_000_000_000)
const EntrySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('income'),
    date: isoDate,
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(1000),
    unitValue: money.nullable(),
    deductStock: z.boolean(),
    note: z.string().trim().max(120),
    paymentMethod: z.enum(['efectivo', 'transferencia']),
  }),
  z.object({
    kind: z.literal('expense'),
    date: isoDate,
    concept: z.string().trim().min(2).max(120),
    category: z.string().trim().min(1).max(40),
    unitValue: money.positive(),
  }),
])

const entryColumns = `id, kind, to_char(date, 'YYYY-MM-DD') as date, concept, category, quantity, unit_value::float8 as "unitValue", stock_deducted as "stockDeducted", payment_method as "paymentMethod"`

app.get('/api/finances', requireAdmin, async (req, res) => {
  const month = String(req.query.month ?? '')
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ error: 'Mes inválido' })
  try {
    await financesReady
    const { rows } = await pool.query(
      `select ${entryColumns} from public.finances
       where date >= $1::date and date < $1::date + interval '1 month'
       order by finances.date desc, created_at desc`,
      [`${month}-01`],
    )
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.post('/api/finances', requireAdmin, async (req, res) => {
  const parsed = EntrySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Revisa los datos del registro' })
  const d = parsed.data
  try {
    await financesReady
    if (d.kind === 'expense') {
      const { rows } = await pool.query(
        `insert into public.finances (kind, date, concept, category, unit_value)
         values ('expense', $1, $2, $3, $4) returning ${entryColumns}`,
        [d.date, d.concept, d.category, d.unitValue],
      )
      return res.status(201).json(rows[0])
    }
    // Una sola sentencia: o se descuenta el stock y queda la venta, o no pasa nada.
    const source = d.deductStock
      ? 'update public.products set stock = stock - $2::int, active = active and stock - $2::int > 0 where id = $1 and stock >= $2::int returning id, name, price'
      : 'select id, name, price from public.products where id = $1'
    const { rows } = await pool.query(
      `with p as (${source})
       insert into public.finances (kind, date, concept, category, product_id, quantity, unit_value, stock_deducted, payment_method)
       select 'income', $3::date, p.name, $4::text, p.id, $2::int, coalesce($5::numeric, p.price), $6::boolean, $7::text from p
       returning ${entryColumns}`,
      [d.productId, d.quantity, d.date, d.note, d.unitValue, d.deductStock, d.paymentMethod],
    )
    if (!rows[0]) return res.status(409).json({ error: 'No hay stock suficiente o el producto ya no existe' })
    if (d.deductStock) broadcastProductsChanged()
    res.status(201).json(rows[0])
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.delete('/api/finances/:id', requireAdmin, async (req, res) => {
  if (!z.string().uuid().safeParse(req.params.id).success) return res.status(400).json({ error: 'Registro inválido' })
  try {
    await financesReady
    // Borrar y devolver al stock van juntos, así un doble clic no suma dos veces.
    await pool.query(
      `with d as (delete from public.finances where id = $1 returning product_id, quantity, stock_deducted)
       update public.products p set stock = p.stock + d.quantity from d where d.stock_deducted and p.id = d.product_id`,
      [req.params.id],
    )
    broadcastProductsChanged()
    res.status(204).end()
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.get('/api/categories', async (_req, res) => {
  try {
    const { rows } = await pool.query('select * from public.categories order by position asc, created_at asc')
    res.json(rows)
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.post('/api/categories', requireAdmin, async (req, res) => {
  const parsed = CategorySchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() })
  const c = parsed.data
  const slug =
    c.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `cat-${Date.now()}`
  try {
    const { rows } = await pool.query(
      'insert into public.categories (id, name, icon, color, position) values ($1, $2, $3, $4, $5) on conflict (id) do update set name = $2, position = $5 returning *',
      [slug, c.name, c.icon ?? 'Sparkles', c.color ?? 'bg-rose-100/80 text-rose-900 border-rose-200', c.position ?? 0],
    )
    broadcastProductsChanged()
    res.status(201).json(rows[0])
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.patch('/api/categories/:id', requireAdmin, async (req, res) => {
  const id = req.params.id
  const parsed = CategorySchema.partial().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() })
  const fields = []
  const values = []
  let i = 1
  for (const [k, v] of Object.entries(parsed.data)) {
    fields.push(`${k} = $${i++}`)
    values.push(v ?? null)
  }
  if (!fields.length) return res.status(400).json({ error: 'Empty patch' })
  values.push(id)
  try {
    const { rows } = await pool.query(
      `update public.categories set ${fields.join(', ')} where id = $${i} returning *`,
      values,
    )
    if (!rows[0]) return res.status(404).json({ error: 'Not found' })
    broadcastProductsChanged()
    res.json(rows[0])
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
  const id = req.params.id
  try {
    await pool.query('delete from public.categories where id = $1', [id])
    broadcastProductsChanged()
    res.status(204).end()
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : 'DB error' })
  }
})

server.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`)
})
