// A small fire: beside the name of a player on a hot streak, and on their darts.
export function FlameShape() {
  return (
    <g className="play-flame">
      <path d="M0,-17C3,-10 11,-6 11,4C11,12 6,17 0,17C-6,17 -11,12 -11,4C-11,-1 -8,-4 -6,-9C-4,-6 -3,-5 -2,-5C-1,-9 -2,-13 0,-17Z" fill="#ff7a1a" stroke="#1b1a14" strokeWidth="2" strokeLinejoin="round" />
      <path d="M0,-3C2,1 6,3 6,8C6,12 3,14.500 0,14.500C-3,14.500 -6,12 -6,8C-6,5 -4,4 -3,1C-2,3 -1,3 0,-3Z" fill="#ffd84a" />
    </g>
  )
}

export default function Flame({ className = 'w-6 h-6' }) {
  return <svg viewBox="-14 -20 28 40" role="img" aria-label="On fire" className={`inline-block shrink-0 overflow-visible ${className}`}><FlameShape /></svg>
}
