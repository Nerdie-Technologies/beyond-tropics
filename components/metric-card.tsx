export function MetricCard({
  label,
  value,
  detail,
  points,
}: {
  label: string
  value: string | number
  detail: string
  points?: number[]
}) {
  const max = points?.length ? Math.max(...points) : 1
  const min = points?.length ? Math.min(...points) : 0
  const range = max - min || 1

  return (
    <section className="glass-panel p-5">
      <div className="flex items-end justify-between gap-3 mb-3">
        <div>
          <p className="text-xs font-semibold uppercase text-clay">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
          <p className="mt-1 text-xs text-quiet">{detail}</p>
        </div>
      </div>
      {points && points.length > 1 && (
        <div className="h-24 w-full flex items-end gap-1">
          {points.map((p, i) => {
            const height = ((p - min) / range) * 100
            return (
              <div
                key={i}
                className="flex-1 rounded-t-md bg-leaf/35"
                style={{ height: `${Math.max(height, 15)}%` }}
                title={`${label}: ${p}`}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
