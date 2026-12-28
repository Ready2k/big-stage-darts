import { Smartphone } from 'lucide-react'
import { holdUpright } from '../config/api'

// In the iPhone app, held sideways: back to the pages for one hand. Phones that
// don't turn by themselves need a button for it.
export default function Upright({ className = '' }) {
  if (!holdUpright) return null
  return <button type="button" className={`btn px-3 ${className}`} onClick={holdUpright} aria-label="Phone view"><Smartphone className="w-5 h-5" /></button>
}
