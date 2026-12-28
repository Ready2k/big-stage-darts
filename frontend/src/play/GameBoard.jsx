// The dartboard of a match in a classic game: where to aim, how each number stands
// (whose it is, dead, done), and what every dart did, right where it landed. Used by
// both views of the main screen and, in arcade mode, by phones.
import { C, SCALE } from '../cinematic/geometry'
import BroadcastBoard, { NUMBER_R } from '../cinematic/BroadcastBoard'
import { COLORS } from '../cinematic/colors'
import { SEGMENTS } from '../boardMm'
import { numbersOf, targetsOf } from './read'
import { useNews } from './useNews'

const spot = (r, turn) => [C + r * Math.sin(turn), C - r * Math.cos(turn)]

// A number's badge over the number ring, with a pip for every life in Killer.
function Badge({ n, badge }) {
  const i = SEGMENTS.indexOf(Number(n)), turn = (i * Math.PI) / 10
  const [x, y] = spot(NUMBER_R, turn)
  const { fill, ink, dead, lives, max } = badge
  return (
    <g>
      <g transform={`rotate(${i * 18} ${x} ${y})`} opacity={dead ? 0.75 : 1}>
        <circle cx={x} cy={y} r="18.5" fill={dead ? '#1b1a14' : fill} stroke="#12110c" strokeWidth="2" />
        <text x={x} y={y + 9} fontSize="26" fontWeight="700" fontFamily="var(--font-score)" textAnchor="middle" fill={dead ? '#8d8a7a' : ink}>{n}</text>
        {dead && <path d={`M${x - 14},${y + 12}L${x + 14},${y - 12}`} stroke="#c4222e" strokeWidth="5" strokeLinecap="round" />}
      </g>
      {max > 0 && !dead && Array.from({ length: max }, (_, k) => {
        const [px, py] = spot(NUMBER_R - 27, turn + (k - (max - 1) / 2) * 0.052)
        return <circle key={k} cx={px} cy={py} r="4.6" fill={k < lives ? '#ff4b57' : '#1b1a14'} stroke="#fff" strokeWidth="1.6" />
      })}
    </g>
  )
}

// Around the Clock is played on a clock.
function ClockHand({ target }) {
  const i = SEGMENTS.indexOf(Number(target))
  if (i < 0) return null
  return (
    <g className="play-hand" style={{ transform: `rotate(${i * 18}deg)`, transformOrigin: `${C}px ${C}px` }}>
      <path d={`M${C - 4},${C - 22} L${C - 3},${C - 92} L${C - 10},${C - 92} L${C},${C - 112} L${C + 10},${C - 92} L${C + 3},${C - 92} L${C + 4},${C - 22}Z`}
        fill="#e2c044" stroke="#1b1a14" strokeWidth="2.5" strokeLinejoin="round" />
    </g>
  )
}

const TONES = { great: '#ffd84a', good: '#7dffa8', flat: '#f2e6c6', bad: '#ff7a70' }
const keepIn = (v, room) => Math.max(room, Math.min(2 * C - room, v))

// The word that jumps out of the board where a dart landed.
function Burst({ news }) {
  const [x, y] = news.pos ? [C + news.pos[0] * SCALE, C - news.pos[1] * SCALE] : [C, C]
  const size = news.tone === 'flat' ? 34 : news.tone === 'great' ? 58 : 46
  const room = Math.min(C - 10, news.text.length * size * 0.24 + 6)
  const above = y > 110                    // or the word would leave the board
  return (
    <g pointerEvents="none">
      {['great', 'good'].includes(news.tone) && (
        <g className="play-rays" style={{ transformOrigin: `${x}px ${y}px` }} stroke={TONES[news.tone]} strokeWidth="5" strokeLinecap="round">
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i * Math.PI) / 5
            return <path key={i} d={`M${x + 24 * Math.cos(a)},${y + 24 * Math.sin(a)}L${x + 42 * Math.cos(a)},${y + 42 * Math.sin(a)}`} />
          })}
        </g>
      )}
      <text x={keepIn(x, room)} y={above ? y - 42 : y + 78} fontSize={size} fontWeight="700" fontFamily="var(--font-score)" textAnchor="middle" fill={TONES[news.tone]}
        stroke="#12110c" strokeWidth="9" strokeLinejoin="round" className="play-burst" style={{ paintOrder: 'stroke' }}>{news.text}</text>
    </g>
  )
}

// A score cut in two, for Halve It.
function Halved({ from, to }) {
  return (
    <span className="relative grid place-items-center font-score font-bold leading-none text-[7rem]">
      <span className="play-half-a" aria-hidden="true">{from}</span>
      <span className="play-half-b" aria-hidden="true">{from}</span>
      <span className="play-halved">{to}</span>
      <i className="play-chop" />
    </span>
  )
}

function Banner({ end }) {
  return (
    <div role="status" className="absolute inset-0 z-30 pointer-events-none flex flex-col items-center justify-center text-center">
      {end.halved && <Halved from={end.halved[0]} to={end.halved[1]} />}
      <p className={`play-banner rounded-lg px-5 py-2 font-score font-bold leading-none ${end.tone === 'bad' ? 'bg-treble text-white' : 'bg-sisal text-ink'}`}>
        <span className="block text-5xl">{end.text}</span>
        {end.sub && <span className="block text-2xl mt-1">{end.sub}</span>}
      </p>
    </div>
  )
}

// `quiet` leaves the banners out, for the broadcast view, which has big calls of its own.
export default function GameBoard({ game, quiet = false, ...board }) {
  const news = useNews(game)
  const banner = !quiet && news?.end
  const numbers = numbersOf(game, COLORS)
  return (
    <>
      <BroadcastBoard targets={targetsOf(game)} {...board}
        under={<>
          {game.mode === 'Around the Clock' && !game.over && <ClockHand target={game.players[game.current].state.target} />}
          {Object.entries(numbers).map(([n, badge]) => <Badge key={n} n={n} badge={badge} />)}
        </>}
        over={news && !banner?.halved && news.text !== banner?.text && <Burst key={news.id} news={news} />} />
      {banner && <Banner key={news.id} end={banner} />}
    </>
  )
}
