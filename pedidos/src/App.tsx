// Rutas de la web.
//   /            tienda (catálogo y destacados)
//   /pedido      revisar y enviar el pedido por WhatsApp
//   /admin/...   panel de administración (se carga aparte para que la tienda sea liviana)
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Loading } from './components/Bits'
import { reloadOnce } from './lib/freshness'
import { CartProvider } from './modules/cart/CartContext'
import CheckoutPage from './modules/shop/CheckoutPage'
import ShopPage from './modules/shop/ShopPage'

// Si el panel no se puede bajar (quedó una versión vieja abierta), la página se recarga sola
const AdminApp = lazy(() => import('./modules/admin/AdminApp').catch((err) => { reloadOnce(); throw err }))

export default function App() {
  return (
    <BrowserRouter>
      <CartProvider>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<ShopPage />} />
            <Route path="/pedido" element={<CheckoutPage />} />
            <Route path="/admin/*" element={<AdminApp />} />
            <Route path="*" element={<ShopPage />} />
          </Routes>
        </Suspense>
      </CartProvider>
    </BrowserRouter>
  )
}
