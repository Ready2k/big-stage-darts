// Tug of War: the rope, with a mud pit in the middle.
import { INK } from './geometry'
import { TEAM } from './skins'

// A little member of a team, leaning back.
const Puller = ({ x, colour, flip, lean }) => (
  <g transform={`translate(${x} 0) scale(${flip ? -1 : 1} 1)`} stroke={INK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <g transform={`rotate(${lean})`}><path d="M-3,0L-9,17M3,0L8,17" strokeWidth="6" /><path d="M-3,0L-9,17M3,0L8,17" stroke="#2b3a55" strokeWidth="3" /><path d="M-7,-18H6L7,3H-7Z" fill={colour} /><circle cy="-25" r="7.5" fill="#f0c8a0" /><path d="M-7,-27C-6,-36 6,-36 7,-28Z" fill="#6b4328" /><path d="M0,-13L17,-10" strokeWidth="6" /><path d="M0,-13L17,-10" stroke="#f0c8a0" strokeWidth="3" /></g>
  </g>
)

export function Rope({ table: { rope, goal, teams }, className = '' }) {
  const step = 120 / Math.max(goal, 1), at = 200 + rope * step       // the flag: 80 and 320 are the ends
  return (
    <svg viewBox="0 0 400 78" role="img" aria-label={rope ? `The ${teams[rope < 0 ? 0 : 1]} are ${Math.abs(rope)} of ${goal} steps ahead` : 'The rope is in the middle'} className={`block w-full ${className}`}>
      <rect y="58" width="400" height="20" rx="4" fill="#5b7a3c" /><path d="M150,58H250C258,66 246,76 236,76H164C154,76 142,66 150,58Z" fill="#6b4728" stroke={INK} strokeWidth="1.6" />
      {[80, 320].map((x, i) => <g key={x}><path d={`M${x},16V60`} stroke={TEAM[i]} strokeWidth="4" strokeDasharray="5 4" /></g>)}
      <g className="pub-glide" style={{ transform: `translate(${at - 200}px, 0px)` }}>
        <path d="M28,41H372" stroke={INK} strokeWidth="7" strokeLinecap="round" /><path d="M28,41H372" stroke="#e0c58a" strokeWidth="3.6" strokeLinecap="round" strokeDasharray="7 3" />
        <path d="M200,38V56L193,50" fill="none" /><path d="M194,36H206V56L200,50L194,56Z" fill="#f0c33c" stroke={INK} strokeWidth="1.8" />
        {[30, 62, 94].map((x) => <g key={x} transform={`translate(0 50)`}><Puller x={x} colour={TEAM[0]} lean={-16} /></g>)}
        {[370, 338, 306].map((x) => <g key={x} transform={`translate(0 50)`}><Puller x={x} colour={TEAM[1]} flip lean={-16} /></g>)}
      </g>
      <text x="4" y="13" fontFamily="var(--font-score)" fontWeight="700" fontSize="14" fill={TEAM[0]}>{teams[0]}</text><text x="396" y="13" textAnchor="end" fontFamily="var(--font-score)" fontWeight="700" fontSize="14" fill={TEAM[1]}>{teams[1]}</text>
      <text x="200" y="14" textAnchor="middle" fontFamily="var(--font-score)" fontWeight="700" fontSize="15" fill="#f2e6c6">{rope ? `${goal - Math.abs(rope)} ${goal - Math.abs(rope) === 1 ? 'step' : 'steps'} to go` : 'All square'}</text>
    </svg>
  )
}
