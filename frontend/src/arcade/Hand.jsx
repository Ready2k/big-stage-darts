// The player's own throwing hand, seen from behind it: their skin, sleeve and
// darts. Drawn in mm with the grip on the barrel at (0,0) and the arm coming up
// from below. `open` is just after the dart has gone.
import { DART_TIP_Y, DartShape } from '../art/Caricature'
import { FlameShape } from '../play/Flame'

const INK = '#17130e'
const round = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }

export const DART_IN_HAND = 1.5                              // mm for each unit of the drawn dart
export const GRIP = (DART_TIP_Y - 39) * DART_IN_HAND         // from its point to where it is held

// Thick strokes [path, width] that read as one shape.
const Part = ({ colour, strokes }) => (
  <>
    {strokes.map(([d, w]) => <path key={d} d={d} className="ink" stroke={INK} strokeWidth={w + 6} {...round} />)}
    {strokes.map(([d, w]) => <path key={d} d={d} stroke={colour} strokeWidth={w} {...round} />)}
  </>
)
// Hides the outline where the hand meets the arm.
const Wrist = ({ colour }) => <path d="M37,80L43,140" stroke={colour} strokeWidth="39" fill="none" />
const Crease = ({ d }) => <path d={d} stroke="rgba(0,0,0,0.28)" strokeWidth="2.4" {...round} />

const ARM = 'M36,84C44,140 56,220 66,420'
const PALM = [['M22,40L36,62', 46], ['M34,60L38,100', 40]]

// The dart of a player on a hot streak is on fire.
export const HotDart = ({ look, hot }) => (
  <>
    {hot && <g transform="translate(0 26) scale(1.25 1.9) rotate(180)"><FlameShape /></g>}
    <DartShape look={look} />
  </>
)

export default function Hand({ look, hot }) {
  const { skin } = look
  const sleeve = look.top === 'vest' ? '#f3efe4' : look.shirt
  return (
    <>
      <Part colour={skin} strokes={[[ARM, 40]]} />
      <Part colour={sleeve} strokes={[['M52,205C58,260 63,330 66,420', 66]]} />
      <path d="M25,206C40,196 64,193 80,198" stroke="rgba(0,0,0,0.25)" strokeWidth="6" {...round} />
      <g data-hand="shut">
        <Part colour={skin} strokes={[['M44,40L30,12L10,1', 16], ['M52,48L42,20L18,13', 15], ...PALM]} />
        <Wrist colour={skin} />
        <g transform={`rotate(180) scale(${DART_IN_HAND}) translate(0 -39)`}><HotDart look={look} hot={hot} /></g>
        <Crease d="M31,13q5,4 5,11M43,22q4,4 4,10" />
        <Part colour={skin} strokes={[['M14,50L-9,30L-3,5', 16]]} />
        <path d="M14,50L30,62" stroke={skin} strokeWidth="24" {...round} />
        <path d="M-7,3q3,-6 8,-3" stroke="rgba(255,255,255,0.55)" strokeWidth="4" {...round} />
      </g>
      <g data-hand="open" style={{ display: 'none' }}>
        <Part colour={skin} strokes={[['M34,44L24,8L14,-22', 15], ['M42,44L40,4L36,-28', 15], ['M50,50L56,14L58,-12', 14], ['M18,56L-8,40L-22,18', 16], ...PALM]} />
        <Wrist colour={skin} />
        <Crease d="M18,10q6,-3 11,0M33,6q6,-3 12,0M50,16q5,-2 10,1" />
      </g>
    </>
  )
}
