import { useDigestStore, type DigestLayout } from '../../store/digestStore';

const OPTIONS: { id: DigestLayout; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'newsprint', label: 'Newsprint' },
];

/**
 * Switches the story list between the current stacked briefing and the newsprint blocks.
 */
export function LayoutToggle() {
  const layout = useDigestStore((state) => state.layout);
  const setLayout = useDigestStore((state) => state.setLayout);

  return (
    <div className="flex items-center justify-center gap-2" role="group" aria-label="Briefing layout">
      {OPTIONS.map((option) => {
        const selected = layout === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => setLayout(option.id)}
            className={`text-xs px-3.5 py-1.5 rounded-full border font-bold cursor-pointer transition-all ${
              selected
                ? 'bg-amber-100 border-amber-300 text-amber-900'
                : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
