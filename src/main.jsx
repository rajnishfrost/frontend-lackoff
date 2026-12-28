import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { startTracking } from './lib/track'

startTracking({
  app: 'lackoff',
  getToken: () => {
    try {
      return JSON.parse(localStorage.getItem('user'))?.token || ''
    } catch {
      return ''
    }
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
