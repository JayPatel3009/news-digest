import { useDigestStore, type DigestLayout } from '../../store/digestStore';

const OPTIONS: { id: DigestLayout; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'newsprint', label: 'Newsprint' },
];

/**
 * Filled amber when selected, the same chip used for topics on the briefing.
 *
 * @param selected - Whether this choice is the active one.
 * @param disabled - Whether the chip cannot be clicked.
 * @returns Tailwind classes for the chip.
 */
export function briefingChoiceClass(selected: boolean, disabled = false): string {
  const state = selected
    ? 'bg-amber-100 border-amber-200 text-amber-900 shadow-sm'
    : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300 hover:text-gray-600';
  const cursor = disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer';
  return `text-xs px-4 py-1.5 rounded-full border font-bold transition-all ${state} ${cursor}`;
}

/**
 * Switches the story list between the current stacked briefing and the newsprint blocks.
 */
export function LayoutToggle() {
  const layout = useDigestStore((state) => state.layout);
  const setLayout = useDigestStore((state) => state.setLayout);

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Briefing layout">
      {OPTIONS.map((option) => {
        const selected = layout === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => setLayout(option.id)}
            className={briefingChoiceClass(selected)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
