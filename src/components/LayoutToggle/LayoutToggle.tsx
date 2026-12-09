import { useDigestStore, type DigestLayout } from '../../store/digestStore';
import { briefingChoiceClass } from './briefingChoiceClass';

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
