import { Code } from './Safe'
import { INK } from './geometry'

// The Cellar Job: a number of the code has been found. It fills every screen: the
// lock rattles, and then springs open on the number. The last number has a scene
// of its own instead (Ending.jsx).
export default function Unlocked({ moment, me, onSkip }) {
  const { n, code, length, name } = moment, left = length - code.length
  return (
    <div role="status" onClick={onSkip} className="animate-pop fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 text-center bg-pit p-6">
      <svg viewBox="-110 -140 220 250" aria-hidden="true" className="h-[42dvh] max-w-full">
        <circle cy="25" r="82" className="pub-burst" fill="none" stroke="#e0bd62" strokeWidth="5" />
        <g className="pub-rattle">
          <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
            <g className="pub-shackle"><path d="M-38,-18V-62a38,38 0 0 1 76,0V-18" fill="none" strokeWidth="29" /><path d="M-38,-18V-62a38,38 0 0 1 76,0V-18" fill="none" stroke="#a9b3b8" strokeWidth="19" /></g>
            <rect x="-76" y="-28" width="152" height="124" rx="20" fill="#e0bd62" /><path d="M-60,78H60" stroke="#b28c38" strokeWidth="7" />
          </g>
          <text className="pub-digit" y="66" textAnchor="middle" fontFamily="var(--font-score)" fontWeight="700" fontSize="98" fill={INK}>{n}</text>
        </g>
      </svg>
      <div className="pub-late flex flex-col items-center gap-5 w-full">
        <p>
          <strong className="block font-score text-6xl leading-none">Unlocked!</strong>
          <span className="block text-xl mt-2">{n} is number {code.length} of {length}.{name && ` ${name === me ? 'You' : name} found it.`}</span>
        </p>
        <Code code={code} found={code.length} length={length} className="w-full max-w-xs" />
        <p className="text-lg font-semibold">{left === 1 ? 'One more to go' : `${left} more to go`}</p>
      </div>
    </div>
  )
}
