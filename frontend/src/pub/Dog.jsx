// The dogs of Crazy Golf and Woolly Jumpers, up and running.
import { INK } from './geometry'

const COATS = { pub: ['#c98a4b', '#d99c5c', '#7d4c2e'], collie: ['#2c2a2b', '#fbf6e8', '#1d1a1a'] }

// Seen from the side, with its nose to the right. `ball` is the colour of the
// golf ball in its mouth.
export function RunningDog({ coat = 'pub', left, ball }) {
  const [back, chest, ear] = COATS[coat]
  return (
    <g transform={left ? 'scale(-1 1)' : undefined} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="17" rx="22" ry="5" fill="rgba(0,0,0,.28)" stroke="none" />
      <g className="pub-bound">
        {[[-13, 'a'], [-9, 'b'], [9, 'b'], [13, 'a']].map(([x, way]) => (
          <g key={x} className={`pub-leg-${way}`} style={{ transformOrigin: `${x}px 5px` }}>
            <path d={`M${x},5V16`} strokeWidth="6.5" /><path d={`M${x},5V16`} stroke={way === 'a' ? chest : back} strokeWidth="3.4" />
          </g>
        ))}
        <path d="M-16,-3C-26,-6 -28,-14 -24,-18" fill="none" strokeWidth="7" /><path d="M-16,-3C-26,-6 -28,-14 -24,-18" fill="none" stroke={back} strokeWidth="3.6" />
        <path d="M-18,0C-19,-9 -8,-11 2,-10C12,-11 18,-6 17,2C16,9 6,8 -2,8C-11,9 -17,8 -18,0Z" fill={back} />
        <path d="M8,-9C16,-10 19,-4 17,2C15,8 9,8 7,3C5,-1 5,-7 8,-9Z" fill={chest} />
        <path d="M11,-9C9,-18 16,-23 23,-21C27,-20 28,-17 33,-16C37,-15 36,-10 32,-9C27,-8 24,-5 19,-5C14,-5 12,-6 11,-9Z" fill={coat === 'collie' ? back : chest} />
        {coat === 'collie' && <path d="M24,-20C27,-19 28,-17 33,-16C37,-15 36,-10 32,-9C28,-9 26,-12 24,-20Z" fill={chest} />}
        <path d="M16,-21C9,-23 5,-15 9,-10C14,-11 17,-15 16,-21Z" fill={ear} />
        <circle cx="23" cy="-16" r="1.7" fill={coat === 'collie' ? '#fff' : INK} stroke="none" /><circle cx="34.5" cy="-14.5" r="2.4" fill={INK} stroke="none" />
        {ball ? <g><circle cx="35" cy="-7" r="7.5" fill="#fff" stroke={ball} strokeWidth="3.4" /><circle cx="35" cy="-7" r="9.3" fill="none" strokeWidth="1.2" /></g>
          : <path d="M29,-9c0,6 5,6 5,1" fill="#e77d86" strokeWidth="1.3" />}
      </g>
    </g>
  )
}
