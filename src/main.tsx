import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initDesign } from './lib/design'
import './styles/muster.css'
import './styles/app.css'

initDesign()
createRoot(document.getElementById('root')!).render(<App />)
