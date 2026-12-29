import '@fontsource-variable/fredoka/index.css'
import '@fontsource-variable/assistant/index.css'
import './styles.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { LangProvider } from './store'

createRoot(document.getElementById('root')!).render(<LangProvider><App /></LangProvider>)
