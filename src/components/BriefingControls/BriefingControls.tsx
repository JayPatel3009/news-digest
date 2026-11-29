import type { BriefingCountry, BriefingLanguage, SearchWindowDays } from '../../domain/index';
import { useDigestStore } from '../../store/digestStore';

const WINDOWS: { id: SearchWindowDays; label: string }[] = [
  { id: 1, label: 'Today' },
  { id: 3, label: '3 days' },
  { id: 7, label: '7 days' },
];

const LANGUAGES: { id: BriefingLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Spanish' },
  { id: 'fr', label: 'French' },
  { id: 'de', label: 'German' },
  { id: 'hi', label: 'Hindi' },
  { id: 'pt', label: 'Portuguese' },
  { id: 'ja', label: 'Japanese' },
  { id: 'zh', label: 'Chinese' },
];

const COUNTRIES: { id: BriefingCountry; label: string }[] = [
  { id: 'any', label: 'Any country' },
  { id: 'us', label: 'United States' },
  { id: 'gb', label: 'United Kingdom' },
  { id: 'au', label: 'Australia' },
  { id: 'nz', label: 'New Zealand' },
  { id: 'ca', label: 'Canada' },
  { id: 'in', label: 'India' },
];

/**
 * Window, language, country, search, and muted publishers.
 * The news filters apply the next time the briefing is compiled.
 */
export function BriefingControls() {
  const {
    windowDays,
    language,
    country,
    briefingSearch,
    mutedSources,
    setWindowDays,
    setLanguage,
    setCountry,
    setBriefingSearch,
    toggleMutedSource,
  } = useDigestStore();

  return (
    <div className="no-print space-y-3 mb-8">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Headline window">
        {WINDOWS.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={windowDays === option.id}
            onClick={() => setWindowDays(option.id)}
            className={chipClass(windowDays === option.id)}
          >
            {option.label}
          </button>
        ))}
        <label className="sr-only" htmlFor="briefing-language">Language</label>
        <select
          id="briefing-language"
          value={language}
          onChange={(event) => setLanguage(event.target.value as BriefingLanguage)}
          className="text-xs border border-gray-200 rounded-full px-3 py-1.5 bg-white"
        >
          {LANGUAGES.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="briefing-country">Country</label>
        <select
          id="briefing-country"
          value={country}
          onChange={(event) => setCountry(event.target.value as BriefingCountry)}
          className="text-xs border border-gray-200 rounded-full px-3 py-1.5 bg-white"
        >
          {COUNTRIES.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      </div>
      <label className="sr-only" htmlFor="briefing-search">Search this briefing</label>
      <input
        id="briefing-search"
        type="search"
        value={briefingSearch}
        onChange={(event) => setBriefingSearch(event.target.value)}
        placeholder="Search this briefing"
        className="w-full max-w-md px-3 py-2 text-sm border border-gray-200 rounded-sm bg-white"
      />
      <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">
        Window, language, and country apply the next time you compile.
      </p>
      {mutedSources.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Hidden sources">
          {mutedSources.map((source) => (
            <button
              key={source}
              type="button"
              onClick={() => toggleMutedSource(source)}
              className="text-[10px] px-2 py-1 rounded-full border border-gray-300 text-gray-600 cursor-pointer"
            >
              Show {source}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function chipClass(selected: boolean): string {
  return selected
    ? 'text-xs px-3 py-1.5 rounded-full border font-bold bg-amber-100 border-amber-300 text-amber-900 cursor-pointer'
    : 'text-xs px-3 py-1.5 rounded-full border font-bold bg-white border-gray-200 text-gray-600 cursor-pointer';
}
