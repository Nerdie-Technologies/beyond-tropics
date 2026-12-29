import { tourPhotoUrl } from '@/lib/tour-photos'

/** A row of a package's photos that scrolls sideways on small screens. */
export function PackageGallery({ photos, title, className = '' }: { photos: string[]; title: string; className?: string }) {
  if (photos.length === 0) return null
  return (
    <div className={`-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1 ${className}`}>
      {photos.map((path, index) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={path} src={tourPhotoUrl(path)} alt={`${title}, photo ${index + 1}`} loading="lazy" decoding="async" className="aspect-[4/3] w-[70%] shrink-0 snap-start rounded-2xl bg-inset object-cover sm:w-[40%]" />
      ))}
    </div>
  )
}
