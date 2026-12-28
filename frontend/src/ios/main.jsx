import { createRoot } from 'react-dom/client'
import '../index.css'
import './ios.css'
import { keepNamesApart } from '../cinematic/commentary'
import { gearFor } from '../config/gear'
import { watchStored } from '../config/storage'
import App from './App'
import { saveSettings } from './files'

keepNamesApart()    // only the names themselves need a recording each
gearFor(true)       // what arcade mode has earned
watchStored(saveSettings)

// iPhones have no navigator.vibrate(), which is what the pages use for a throw.
const tap = window.webkit?.messageHandlers?.tap
if (tap) navigator.vibrate = () => { tap.postMessage(null); return true }

// Some settings are written without store().
document.addEventListener('visibilitychange', () => { if (document.hidden) saveSettings() })

createRoot(document.getElementById('root')).render(<App />)
