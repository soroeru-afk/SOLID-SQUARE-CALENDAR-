import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { initPwaInitialWindowSize } from './pwaWindowResize'

initPwaInitialWindowSize('solid-square-calendar:pwa-initial-sized-v1')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
