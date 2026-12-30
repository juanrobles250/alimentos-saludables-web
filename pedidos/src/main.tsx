import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fuentes de la marca servidas desde la propia web (necesario para exportar imágenes)
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-900.css'
import '@fontsource/yellowtail/latin-400.css'
import './styles/base.css'
import App from './App'
import { installStaleGuards } from './lib/freshness'

installStaleGuards()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
