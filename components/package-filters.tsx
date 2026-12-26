import { BADGE_LANGUAGES } from '@/lib/validations/onboarding'

type Props = {
  locations: string[]
  current: {
    q?: string
    location?: string
    minPrice?: string
    maxPrice?: string
    languages: string[]
  }
}

export function PackageFilters({ locations, current }: Props) {
  return (
    <details
      open
      className="rounded-lg border border-[#D9C79C] bg-white/50 p-4 lg:[&>*]:!block lg:[&>summary]:hidden"
    >
      <summary className="cursor-pointer text-sm font-medium text-[#163A2E] lg:hidden">
        Filters
      </summary>

      <form method="GET" action="/packages" className="mt-4 space-y-5 lg:mt-0">
        <div className="space-y-1.5">
          <label htmlFor="q" className="text-sm font-medium text-[#163A2E]">
            Search
          </label>
          <input
            id="q"
            name="q"
            type="text"
            defaultValue={current.q}
            placeholder="Tour name or activity"
            className="w-full rounded-md border border-[#D9C79C] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="location" className="text-sm font-medium text-[#163A2E]">
            Location
          </label>
          <select
            id="location"
            name="location"
            defaultValue={current.location ?? ''}
            className="w-full rounded-md border border-[#D9C79C] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]"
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
          <span className="text-sm font-medium text-[#163A2E]">Price (RM)</span>
          <div className="flex items-center gap-2">
            <input
              name="minPrice"
              type="number"
              min={0}
              defaultValue={current.minPrice}
              placeholder="Min"
              className="w-full rounded-md border border-[#D9C79C] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]"
            />
            <span className="text-[#1C2420]/50">–</span>
            <input
              name="maxPrice"
              type="number"
              min={0}
              defaultValue={current.maxPrice}
              placeholder="Max"
              className="w-full rounded-md border border-[#D9C79C] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D5B]"
            />
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-[#163A2E]">Guide language</legend>
          <div className="flex flex-col gap-1.5">
            {BADGE_LANGUAGES.map((lang) => (
              <label key={lang} className="flex items-center gap-2 text-sm text-[#1C2420]">
                <input
                  type="checkbox"
                  name="languages"
                  value={lang}
                  defaultChecked={current.languages.includes(lang)}
                  className="h-4 w-4 rounded border-[#D9C79C] text-[#2E7D5B] focus:ring-[#2E7D5B]"
                />
                {lang}
              </label>
            ))}
          </div>
        </fieldset>

        <button
          type="submit"
          className="w-full rounded-md bg-[#163A2E] px-4 py-2.5 text-sm font-medium text-[#F2ECD8] hover:bg-[#2E7D5B]"
        >
          Apply filters
        </button>
      </form>
    </details>
  )
}
