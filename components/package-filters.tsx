import { BADGE_LANGUAGES } from '@/lib/validations/onboarding'

type Props = {
  locations: string[]
  current: {
    q?: string
    location?: string
    minPrice?: string
    maxPrice?: string
    languages: string[]
    muslimFriendly: boolean
  }
}

export function PackageFilters({ locations, current }: Props) {
  return (
    <details
      open
      className="glass-panel h-fit p-5 lg:[&>*]:!block lg:[&>summary]:!hidden"
    >
      <summary className="cursor-pointer text-sm font-medium text-ink lg:hidden">
        Filters
      </summary>

      <form method="GET" action="/packages" className="mt-4 space-y-5 lg:mt-0">
        <div className="space-y-1.5">
          <label htmlFor="q" className="text-sm font-medium text-ink">
            Search
          </label>
          <input
            id="q"
            name="q"
            type="text"
            defaultValue={current.q}
            placeholder="Tour name or activity"
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-leaf"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="location" className="text-sm font-medium text-ink">
            Location
          </label>
          <select
            id="location"
            name="location"
            defaultValue={current.location ?? ''}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-leaf"
          >
            <option value="">Anywhere</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <span className="text-sm font-medium text-ink">Price (RM)</span>
          <div className="flex items-center gap-2">
            <input
              name="minPrice"
              type="number"
              min={0}
              defaultValue={current.minPrice}
              placeholder="Min"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-leaf"
            />
            <span className="text-body/50">–</span>
            <input
              name="maxPrice"
              type="number"
              min={0}
              defaultValue={current.maxPrice}
              placeholder="Max"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-ink">Guide language</legend>
          <div className="flex flex-col gap-1.5">
            {BADGE_LANGUAGES.map((lang) => (
              <label key={lang} className="flex items-center gap-2 text-sm text-body">
                <input
                  type="checkbox"
                  name="languages"
                  value={lang}
                  defaultChecked={current.languages.includes(lang)}
                  className="h-4 w-4 rounded border-sand-line text-leaf focus:ring-leaf"
                />
                {lang}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex items-center gap-2 text-sm text-body">
          <input type="checkbox" name="muslimFriendly" value="1" defaultChecked={current.muslimFriendly} className="h-4 w-4 rounded border-sand-line text-leaf focus:ring-leaf" />
          Muslim-friendly
        </label>

        <button
          type="submit"
          className="w-full press rounded-full bg-brand px-4 py-2.5 text-sm font-medium text-cream hover:bg-brand-hover"
        >
          Apply filters
        </button>
      </form>
    </details>
  )
}
