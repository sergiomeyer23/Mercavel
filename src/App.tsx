import { lazy } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ComDados from './components/ComDados'
import Home from './pages/Home'
import NaoEncontrada from './pages/NaoEncontrada'
import { CestaProvider } from './context/BasketContext'

// a home abre com o resumo calculado no build; as outras páginas (e a base de preços) só são baixadas
// quando a pessoa entra nelas
const Busca = lazy(() => import('./pages/Busca'))
const Produto = lazy(() => import('./pages/Produto'))
const Categorias = lazy(() => import('./pages/Categorias'))
const Categoria = lazy(() => import('./pages/Categoria'))
const Mercados = lazy(() => import('./pages/Mercados'))
const Mercado = lazy(() => import('./pages/Mercado'))
const Cesta = lazy(() => import('./pages/Cesta'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Contribuir = lazy(() => import('./pages/Contribuir'))
const MeusEnvios = lazy(() => import('./pages/MeusEnvios'))

const comDados = (pagina: ReactNode) => <ComDados>{pagina}</ComDados>

export default function App() {
  return (
    <CestaProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/busca" element={comDados(<Busca />)} />
            <Route path="/produto/:id" element={comDados(<Produto />)} />
            <Route path="/categorias" element={comDados(<Categorias />)} />
            <Route path="/categoria/:slug" element={comDados(<Categoria />)} />
            <Route path="/mercados" element={comDados(<Mercados />)} />
            <Route path="/mercado/:slug" element={comDados(<Mercado />)} />
            <Route path="/cesta" element={comDados(<Cesta />)} />
            <Route path="/dashboard" element={comDados(<Dashboard />)} />
            <Route path="/contribuir" element={comDados(<Contribuir />)} />
            <Route path="/contribuicoes" element={comDados(<MeusEnvios />)} />
            <Route path="*" element={<NaoEncontrada />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CestaProvider>
  )
}
