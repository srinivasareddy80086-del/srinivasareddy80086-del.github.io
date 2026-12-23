import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/saira/latin-400.css'
import '@fontsource/saira/latin-500.css'
import '@fontsource/saira/latin-600.css'
import '@fontsource/saira-extra-condensed/latin-600.css'
import '@fontsource/saira-extra-condensed/latin-700.css'
import './styles/global.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
