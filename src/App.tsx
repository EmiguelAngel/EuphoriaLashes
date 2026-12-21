import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { clearAdminToken, verifyAdminSession } from './lib/auth'
import { lazy, Suspense, useEffect, useState } from 'react'
import { CartProvider } from './lib/cart'
import { CartDrawer } from './components/CartDrawer'
import { Snow } from './components/Snow'

const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })))

const FinancePage = lazy(() => import('./pages/FinancePage').then((m) => ({ default: m.FinancePage })))

function RequireAdmin({ children }: { children: React.ReactElement }) {
  const [status, setStatus] = useState<'checking' | 'ok' | 'no'>('checking')

  useEffect(() => {
    let mounted = true
    void verifyAdminSession().then((ok) => {
      if (!mounted) return
      if (!ok) clearAdminToken()
      setStatus(ok ? 'ok' : 'no')
    })
    return () => {
      mounted = false
    }
  }, [])

  if (status === 'checking') {
    return (
      <div className="min-h-dvh bg-[color:var(--el-bg)]">
        <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4 py-8 text-sm text-neutral-600">
          Verificando sesión...
        </main>
      </div>
    )
  }
  if (status === 'no') return <Navigate to="/admin/login" replace />
  return children
}

export default function App() {
  const inAdmin = useLocation().pathname.startsWith('/admin')
  return (
    <CartProvider>
      {inAdmin ? null : <Snow />}
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/finanzas"
            element={
              <RequireAdmin>
                <FinancePage />
              </RequireAdmin>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <CartDrawer />
    </CartProvider>
  )
}

