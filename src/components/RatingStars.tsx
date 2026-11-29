import { Star } from 'lucide-react'

// Always-visible 5-star rating with fractional fill. Shows grey stars and a
// dash when there are no genuine reviews yet (never fabricates a rating).
export default function RatingStars({
  rating,
  count,
  starClass = 'h-3.5 w-3.5',
}: {
  rating: number | null | undefined
  count: number | null | undefined
  starClass?: string
}) {
  const r = typeof rating === 'number' ? rating : 0
  const c = typeof count === 'number' ? count : 0
  const safe = Number.isFinite(r) && r > 0 ? Math.max(0, Math.min(5, r)) : 0
  const pct = (safe / 5) * 100
  return (
    <div className="flex items-center gap-1" aria-label={safe > 0 ? `Rated ${safe.toFixed(1)} out of 5` : 'No reviews yet'}>
      <span className="relative inline-flex">
        <span className="flex text-slate-300">
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} className={`${starClass} fill-current`} />
          ))}
        </span>
        <span className="absolute inset-0 overflow-hidden" style={{ width: `${pct}%` }}>
          <span className="flex text-amber">
            {[0, 1, 2, 3, 4].map((i) => (
              <Star key={i} className={`${starClass} fill-current`} />
            ))}
          </span>
        </span>
      </span>
      <span className="text-xs font-bold text-ink">{safe > 0 ? safe.toFixed(1) : '—'}</span>
      {c > 0 && <span className="text-[11px] text-muted">({c})</span>}
    </div>
  )
}