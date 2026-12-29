import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/hanken-grotesk'
import './index.css'
import App from './App.tsx'
import { StoreProvider } from './store'
import { ErrorBoundary } from './ui/ErrorBoundary'

// After an update, a page left open asks for files that no longer exist: load the new version, but never in a loop.
window.addEventListener('vite:preloadError', () => {
  if (Date.now() - Number(sessionStorage.getItem('updated') ?? 0) < 30_000) return
  sessionStorage.setItem('updated', String(Date.now()))
  location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <StoreProvider>
        <App />
      </StoreProvider>
    </ErrorBoundary>
  </StrictMode>,
)
