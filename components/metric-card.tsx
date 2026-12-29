export function MetricCard({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <section className="glass-panel p-5">
      <p className="text-xs font-semibold uppercase text-clay">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-xs text-quiet">{detail}</p>
    </section>
  )
}
