// Who sleeps beside the safe in The Cellar Job, and who comes running at the end: the
// landlord, the captain, the mummy or the dragon.
import { INK } from './geometry'

const LOOKS = {
  cellar: { skin: '#f0c8a0', angry: '#ee9d7c', beard: '#6b4328', bed: '#8a5a33', blanket: '#17784a' },
  ship: { skin: '#e8b98c', angry: '#e08a66', beard: '#1d1a1a', bed: '#5a3a22', blanket: '#7a1f2b' },
  tomb: { skin: '#e6d9b8', angry: '#e6d9b8', beard: 'none', bed: '#c9a24a', blanket: '#2f7f86' },
}

const Bandages = ({ d }) => <path d={d} fill="none" stroke="#b3a47c" strokeWidth="2" />

// ── asleep ──
function Head({ place, up, stirs }) {
  const { skin, beard } = LOOKS[place]
  const eyes = up ? <><circle cx="33" cy="27" r="4" fill="#fff" /><circle cx="47" cy="27" r="4" fill="#fff" /><circle cx="33" cy="27" r="1" fill={INK} /><circle cx="47" cy="27" r="1" fill={INK} />{place !== 'tomb' && <path d="M29,19l8,3M51,19l-8,3" />}</>
    : <><path d="M29,27q4,3 8,0" fill="none" />{stirs ? <circle cx="47" cy="27" r="3" fill="#fff" /> : <path d="M43,27q4,3 8,0" fill="none" />}</>
  return (
    <>
      <circle cx="40" cy="28" r="19" fill={skin} />
      {place === 'cellar' && <><path d="M21,24C20,4 60,4 59,24C50,15 32,15 21,24Z" fill="#c4222e" /><path d="M56,14C68,12 72,20 70,28" fill="none" strokeWidth="8" /><path d="M56,14C68,12 72,20 70,28" fill="none" stroke="#c4222e" strokeWidth="4.5" /><circle cx="70" cy="30" r="5" fill="#f2e6c6" /></>}
      {place === 'ship' && <><path d="M14,18C22,10 24,-2 40,-4C56,-2 58,10 66,18C52,12 28,12 14,18Z" fill="#20272b" /><path d="M16,17C30,11 50,11 64,17" fill="none" stroke="#e0bd62" strokeWidth="2.4" /><circle cx="40" cy="5" r="4" fill="#f2e6c6" strokeWidth="1.4" /></>}
      {place === 'tomb' && <Bandages d="M23,19L57,13M21,25L59,20M22,34L58,31M25,40L55,37M30,45L50,43" />}
      {eyes}
      {place === 'ship' && <><path d="M22,20L52,33" strokeWidth="2" /><circle cx="33" cy="26" r="5.4" fill={INK} /></>}
      {beard !== 'none' && <path d={place === 'ship' ? 'M24,36C31,32 38,33 40,36C42,33 49,32 56,36C56,50 46,56 40,57C34,56 24,50 24,36Z' : 'M28,38C32,32 38,33 40,36C42,33 48,32 52,38C46,41 34,41 28,38Z'} fill={beard} />}
    </>
  )
}

const DragonAsleep = ({ up, stirs }) => (
  <>
    <path d="M2,70C10,54 28,50 44,54C62,46 92,48 116,70Z" fill="#e0bd62" />
    {[[14, 64], [28, 59], [104, 64], [90, 58], [60, 55]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="6" ry="3" fill="#f0c33c" strokeWidth="1.4" />)}
    <path d="M46,60C44,30 78,16 98,30C116,42 110,62 94,64C74,68 56,68 46,60Z" fill="#3f9a5c" />
    <path d="M60,28l4,-11l7,8l6,-12l7,11l8,-9l3,13" fill="#e58a22" />
    <path d="M94,64C112,68 122,58 116,46" fill="none" strokeWidth="9" /><path d="M94,64C112,68 122,58 116,46" fill="none" stroke="#3f9a5c" strokeWidth="5" />
    <g className="pub-glide" style={{ transform: up ? 'translate(0px, -16px)' : 'none' }}>
      <path d="M10,52C8,40 20,34 32,34C46,30 62,36 60,50C58,62 40,62 30,60C20,62 11,60 10,52Z" fill="#4fb06e" />
      <path d="M44,34L48,20L53,36M34,34L35,21L42,34" fill="#f2e6c6" />
      <path d="M10,54C22,59 34,57 40,54" fill="none" /><circle cx="15" cy="47" r="1.6" fill={INK} stroke="none" />
      {up ? <><circle cx="36" cy="43" r="5" fill="#ffe08a" /><path d="M36,39V47" strokeWidth="2.6" /><path d="M29,37l12,3" /></> : stirs ? <circle cx="36" cy="44" r="3.4" fill="#ffe08a" /> : <path d="M31,44q5,4 10,0" fill="none" />}
      {up && <path d="M9,53C-6,46 -8,60 -14,54C-12,66 0,64 10,59Z" fill="#f0a93a" strokeWidth="1.8" />}
    </g>
  </>
)

export function Sleeping({ place, up, stirs, className }) {
  const { bed, blanket } = LOOKS[place] ?? {}
  return (
    <svg viewBox="0 -14 120 88" aria-hidden="true" className={className}>
      <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        {place === 'cave' ? <DragonAsleep up={up} stirs={stirs} /> : (
          <>
            <rect x="4" y="34" width="112" height="36" rx="5" fill={bed} /><rect x="10" y="26" width="52" height="24" rx="9" fill="#f2e6c6" />
            <g className="pub-glide" style={{ transform: up ? 'translate(0px, -12px)' : 'none' }}><Head place={place} up={up} stirs={stirs} /></g>
            <path d="M48,46C70,40 100,42 112,48V70H44Z" fill={blanket} /><path d="M48,46C70,40 100,42 112,48V54C96,49 70,47 46,53Z" fill={place === 'tomb' ? '#e0bd62' : '#f2e6c6'} />
            {place === 'tomb' && <path d="M56,60H108M58,66H106" stroke="#e0bd62" strokeWidth="2" />}
          </>
        )}
      </g>
      {!up && !stirs && <><text x="74" y="16" className="pub-zzz" style={{ fontSize: 19 }}>z</text><text x="86" y="6" className="pub-zzz" style={{ fontSize: 19 }}>z</text></>}
    </svg>
  )
}

// ── on the run ──
const ink = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: 'round', strokeLinecap: 'round' }
const Limb = ({ d, colour, wide = 22 }) => <><path d={d} strokeWidth={wide + 7} fill="none" /><path d={d} stroke={colour} strokeWidth={wide} fill="none" /></>

function Dragon() {
  return (
    <svg viewBox="-60 -10 330 300" aria-hidden="true" className="h-full w-auto overflow-visible">
      <ellipse cx="80" cy="278" rx="92" ry="9" fill="rgba(0,0,0,.3)" />
      <g {...ink}>
        <Limb d="M30,206C-20,220 -40,190 -48,150" colour="#3f9a5c" wide={24} /><path d="M-60,152L-48,122L-34,150Z" fill="#e58a22" />
        <g className="pub-stride-b" style={{ transformOrigin: '54px 220px' }}><Limb d="M54,216L46,264" colour="#3f9a5c" wide={28} /></g>
        <g className="pub-stride-a" style={{ transformOrigin: '112px 220px' }}><Limb d="M112,216L120,264" colour="#3f9a5c" wide={28} /></g>
        <g className="pub-flap" style={{ transformOrigin: '60px 130px' }}><path d="M70,140C50,90 10,60 -34,56C-20,76 -18,88 -22,104C-4,102 4,110 6,124C24,122 40,130 62,156Z" fill="#e58a22" /></g>
        <path d="M14,196C8,140 62,112 104,128C146,140 156,196 134,222C110,246 24,246 14,196Z" fill="#4fb06e" />
        <path d="M76,214C70,176 96,146 130,152C148,176 148,206 130,224C110,236 82,236 76,214Z" fill="#f2e6c6" /><path d="M82,186H142M80,204H142" strokeWidth="2.4" fill="none" />
        <path d="M96,146C88,98 100,72 126,58L158,92C140,104 138,128 144,150Z" fill="#4fb06e" />
        {[[92, 122], [90, 98], [96, 74]].map(([x, y]) => <path key={y} d={`M${x},${y}l-20,-8l12,-14z`} fill="#e58a22" />)}
        <path d="M108,62C104,24 142,8 170,24C186,28 214,34 222,52C224,66 208,70 190,70C178,72 170,78 160,92C132,100 110,88 108,62Z" fill="#4fb06e" />
        <path d="M160,92C178,96 198,92 210,82L190,70C178,72 168,78 160,92Z" fill="#a32330" /><path d="M176,72l4,10l6,-11l5,10l5,-12" fill="#fff" strokeWidth="2" />
        <path d="M122,26L108,-10L140,14ZM144,14L142,-18L162,18Z" fill="#f2e6c6" />
        <circle cx="156" cy="40" r="11" fill="#ffe08a" /><path d="M157,31V50" strokeWidth="5" /><path d="M138,24L170,34" strokeWidth="7" /><circle cx="210" cy="48" r="3" fill={INK} />
        <g className="pub-flame" style={{ transformOrigin: '212px 78px' }}><path d="M212,74C236,56 250,76 268,60C262,84 270,92 256,104C246,92 230,106 210,86Z" fill="#f0a93a" /><path d="M214,78C228,70 238,82 250,76C246,90 230,92 214,84Z" fill="#ffe08a" stroke="none" /></g>
        <Limb d="M120,172L160,180" colour="#4fb06e" wide={18} /><path d="M164,170l12,-3M168,180l12,2M164,190l10,6" strokeWidth="6" />
      </g>
    </svg>
  )
}

function Man({ place }) {
  const { angry, beard } = LOOKS[place], mummy = place === 'tomb', captain = place === 'ship'
  const leg = mummy ? '#e6d9b8' : captain ? '#2b3a55' : '#f0c8a0', shoe = mummy ? '#cfc09a' : captain ? '#1d1a1a' : '#c4222e', coat = mummy ? '#e6d9b8' : captain ? '#7a1f2b' : '#f2e6c6'
  return (
    <svg viewBox="-20 -10 250 300" aria-hidden="true" className="h-full w-auto overflow-visible">
      <ellipse cx="96" cy="278" rx="62" ry="8" fill="rgba(0,0,0,.3)" />
      <g {...ink}>
        <g className="pub-stride-b" style={{ transformOrigin: '84px 220px' }}><Limb d="M84,216L70,262" colour={leg} wide={18} /><path d="M54,262q18,-12 36,2l2,10h-40z" fill={shoe} /></g>
        <g className="pub-stride-a" style={{ transformOrigin: '112px 220px' }}><Limb d="M112,216L122,262" colour={leg} wide={18} /><path d="M108,262q18,-12 36,2l2,10h-40z" fill={shoe} /></g>
        <path d="M66,132C96,118 128,124 138,140C152,170 154,206 160,232L142,226L128,238L110,228L92,240L74,228L54,236C50,200 52,160 66,132Z" fill={coat} />
        {mummy ? <><path d="M62,150L142,142M58,172L148,160M56,196L152,182M55,216L156,204" stroke="#b3a47c" strokeWidth="4" fill="none" /><path d="M56,226C30,240 20,222 2,238" fill="none" strokeWidth="13" /><path d="M56,226C30,240 20,222 2,238" fill="none" stroke="#e6d9b8" strokeWidth="7" /></>
          : captain ? <><path d="M98,130L92,232M98,130C112,160 116,200 112,228" stroke="#e0bd62" strokeWidth="4" fill="none" /><path d="M57,188L152,184" strokeWidth="15" /><rect x="92" y="177" width="22" height="19" rx="3" fill="#e0bd62" /></>
            : <path d="M74,142L64,226M98,134V230M122,138L140,224" stroke="#8fb0d0" strokeWidth="4" fill="none" />}
        {mummy ? <><Limb d="M70,152L176,142" colour="#d8caa4" /><circle cx="182" cy="142" r="13" fill="#d8caa4" /><Limb d="M126,152L200,164" colour="#e6d9b8" /><circle cx="206" cy="165" r="13" fill="#e6d9b8" /></> : (
          <>
            <g className="pub-broom" style={{ transformOrigin: '130px 150px' }}>
              {captain ? <><path d="M156,120C186,86 200,50 196,2C222,44 214,94 174,130Z" fill="#dfe6ea" /><path d="M144,112C160,96 186,116 178,136" fill="none" strokeWidth="12" /><path d="M144,112C160,96 186,116 178,136" fill="none" stroke="#e0bd62" strokeWidth="6" /></>
                : <><path d="M128,196L194,24" strokeWidth="12" /><path d="M128,196L194,24" stroke="#8a5a33" strokeWidth="6" /><path d="M184,30L206,38L222,-6C208,-16 196,-18 186,-14Z" fill="#e0bd62" /><path d="M194,30L200,-10M202,33L212,-6" strokeWidth="2" /></>}
              <Limb d="M126,150L160,112" colour={coat} /><circle cx="163" cy="107" r="14" fill="#f0c8a0" />
            </g>
            <Limb d="M74,152L46,184L70,196" colour={coat} />{captain ? <path d="M70,188C94,184 94,212 78,212" fill="none" stroke="#a9b3b8" strokeWidth="7" /> : <circle cx="74" cy="196" r="14" fill="#f0c8a0" />}
          </>
        )}
        <path d="M50,78C48,40 78,26 104,30C134,34 148,58 142,92C138,122 114,132 90,128C64,124 50,106 50,78Z" fill={angry} />
        {mummy && <path d="M56,58L138,46M50,74L70,72M52,98L142,92M60,114L134,108M74,126L118,122" stroke="#b3a47c" strokeWidth="4" fill="none" />}
        {place === 'cellar' && <><path d="M46,62C44,18 86,0 118,16C136,24 146,44 146,60C116,46 78,46 46,62Z" fill="#c4222e" /><path d="M62,24C30,6 6,22 -4,52" fill="none" strokeWidth="22" /><path d="M62,24C30,6 6,22 -4,52" fill="none" stroke="#c4222e" strokeWidth="15" /><circle cx="-6" cy="58" r="13" fill="#f2e6c6" /><path d="M44,58C78,40 116,40 148,56L147,70C116,54 78,56 46,72Z" fill="#f2e6c6" /></>}
        {captain && <><path d="M26,58C50,44 48,4 98,0C150,4 146,44 172,56C130,42 70,42 26,58Z" fill="#20272b" /><path d="M30,56C72,40 128,40 168,54" fill="none" stroke="#e0bd62" strokeWidth="5" /><circle cx="100" cy="22" r="9" fill="#f2e6c6" strokeWidth="2.4" /><circle cx="97" cy="21" r="1.8" fill={INK} /><circle cx="103" cy="21" r="1.8" fill={INK} /></>}
        <circle cx="96" cy="78" r="11" fill={mummy ? '#ffe08a' : '#fff'} /><circle cx="126" cy="78" r="11" fill={mummy ? '#ffe08a' : '#fff'} /><circle cx="99" cy="79" r="3" fill={INK} /><circle cx="129" cy="79" r="3" fill={INK} />
        {captain && <><path d="M54,60L140,98" strokeWidth="4" /><circle cx="96" cy="78" r="14" fill={INK} /></>}
        <path d="M80,62L106,74M142,62L117,74" strokeWidth="7" />{!mummy && <path d="M112,82q14,6 4,14h-10" fill="#e27f62" />}
        {beard !== 'none' && <path d={captain ? 'M62,98C84,90 102,94 111,99C122,93 134,94 144,100C142,142 122,164 104,166C84,162 66,140 62,98Z' : 'M74,100C88,92 102,94 111,99C122,93 134,96 142,104C134,110 120,108 111,104C100,110 86,110 74,100Z'} fill={beard} />}
        <path d="M94,110h32c2,18 -30,18 -32,0z" fill="#5b1420" />
      </g>
    </svg>
  )
}

export const Chaser = ({ place }) => (place === 'cave' ? <Dragon /> : <Man place={place} />)
