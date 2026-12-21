import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './app/App'
import './styles.css'
import './app/shell.css'
import './shared/ui/search-controls.css'
import './shared/ui/admin-table.css'
import './shared/forms/forms.css'

// The configured branding image overrides the official bundled fallback.
let faviconObjectUrl: string | undefined
async function refreshFavicon() {
  const icon = document.getElementById('chasqui-favicon') as HTMLLinkElement | null
  if (!icon) return
  try {
    const response = await fetch('/api/branding/favicon', { credentials: 'same-origin', cache: 'no-store' })
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) return
    const next = URL.createObjectURL(await response.blob())
    icon.href = next
    if (faviconObjectUrl) URL.revokeObjectURL(faviconObjectUrl)
    faviconObjectUrl = next
  } catch { /* The official local icon remains available. */ }
}
void refreshFavicon()
window.addEventListener('chasqui:branding', () => void refreshFavicon())

const root = document.getElementById('root')
if (!root) throw new Error('No se encontró la raíz de la aplicación.')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter><App /></BrowserRouter>
  </StrictMode>,
)
