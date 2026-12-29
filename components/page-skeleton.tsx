/** Shown at once while a signed-in page loads its data. */
export function PageSkeleton() {
  return (
    <div className="min-h-screen bg-canvas" role="status" aria-label="Loading page">
      <div className="h-16 bg-forest" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="skeleton h-9 w-64 max-w-full" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="skeleton h-28" />)}
        </div>
        <div className="skeleton mt-8 h-72" />
      </div>
    </div>
  )
}
