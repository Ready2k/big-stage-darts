import Avatar from './Avatar'
import { signed } from '../gameInfo'
import { useFetched } from '../hooks/useFetched'


// Everyone's friendly rating, from ordinary matches between people.
export default function Ratings({ avatarMap }) {
  const { data: people, failed } = useFetched('/ratings')
  return (
    <section>
      <h2 className="title">Friendly ratings</h2>
      <p className="text-lg text-mute mt-2 mb-5">From matches between people, in every game. Everyone starts on 1000, and beating someone rated above you moves you further. The computer and handicapped matches don’t count.</p>
      {failed && <p>The ratings can’t be loaded.</p>}
      {people?.length === 0 && <p className="text-lg">Nobody has a rating yet. Finish a match against somebody and it starts here.</p>}
      <ol>
        {people?.map((p, i) => (
          <li key={p.name} className="flex items-center gap-4 px-3 py-1.5 border-b border-line">
            <span className="w-8 text-right font-score font-bold text-2xl tabular-nums">{i + 1}</span>
            <Avatar id={avatarMap[p.name]} className="w-10 h-10" />
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-lg leading-tight truncate">{p.name}</span>
              <span className="block text-mute text-[0.9375rem]">Won {p.won}, lost {p.lost}. Last match {signed(p.last)}</span>
            </span>
            <span className="font-score font-bold text-3xl tabular-nums">{p.rating}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
