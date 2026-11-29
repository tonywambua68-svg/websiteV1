export default function ArticleBody({ body }: { body: string }) {
  const lines = body.split('\n')
  return (
    <div className="space-y-3">
      {lines.map((raw, i) => {
        const line = raw.trim()
        if (!line) return null
        if (line.startsWith('## ')) return <h2 key={i} className="pt-2 font-display text-base font-bold text-ink">{line.slice(3)}</h2>
        if (/^\d+\.\s/.test(line)) return <p key={i} className="ml-4 text-sm leading-relaxed text-slate-600">{line}</p>
        return <p key={i} className="text-sm leading-relaxed text-slate-600">{line}</p>
      })}
    </div>
  )
}