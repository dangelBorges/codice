import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './lib/monacoSetup'
import './index.css'
import App from './App.tsx'
import { initContentFromStorage } from './content/registry'

initContentFromStorage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
