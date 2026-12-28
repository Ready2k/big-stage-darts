import { Tv } from 'lucide-react'

// Only in the iPhone app: the broadcast show is on this same phone, held sideways.
export default function BigShow({ onShow, className = '' }) {
  if (!onShow) return null
  return <button type="button" className={`btn ${className}`} onClick={onShow}><Tv className="w-4 h-4" /> Big show</button>
}
