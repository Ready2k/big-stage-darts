import { Code } from '../pub/Safe'
import { INK } from '../pub/geometry'

// The Cellar Job: a number of the code has been found. It fills every phone, with
// the lock springing open on the number.
export default function Unlocked({ moment, me }) {
  const { n, code, length, name } = moment, left = length - code.length
  return (
    <div role="status" className="animate-pop fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 text-center bg-pit p-6">
      <svg viewBox="-110 -140 220 250" aria-hidden="true" className="h-[42dvh] max-w-full">
        <circle cy="25" r="82" className="pub-burst" fill="none" stroke="#e0bd62" strokeWidth="5" />
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <g className="pub-shackle"><path d="M-38,-18V-62a38,38 0 0 1 76,0V-18" fill="none" strokeWidth="29" /><path d="M-38,-18V-62a38,38 0 0 1 76,0V-18" fill="none" stroke="#a9b3b8" strokeWidth="19" /></g>
          <rect x="-76" y="-28" width="152" height="124" rx="20" fill="#e0bd62" /><path d="M-60,78H60" stroke="#b28c38" strokeWidth="7" />
        </g>
        <text className="pub-digit" y="66" textAnchor="middle" fontFamily="var(--font-score)" fontWeight="700" fontSize="98" fill={INK}>{n}</text>
      </svg>
      <p>
        <strong className="block font-score text-6xl leading-none">{left ? 'Unlocked!' : 'The safe is open!'}</strong>
        <span className="block text-xl mt-2">{n} is number {code.length} of {length}.{name && ` ${name === me ? 'You' : name} found it.`}</span>
      </p>
      <Code code={code} found={code.length} length={length} over={!left} className="w-full max-w-xs" />
      {left > 0 && <p className="text-lg font-semibold">{left === 1 ? 'One more to go' : `${left} more to go`}</p>}
    </div>
  )
}
