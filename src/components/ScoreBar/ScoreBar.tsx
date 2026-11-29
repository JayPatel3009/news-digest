import { useEffect, useState } from 'react';
import { clampRelevanceScore } from '../../utils/relevanceScore';

interface ScoreBarProps {
  score: number;
}

const WIDTH_CLASS = [
  'w-0',
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-full',
] as const;

/**
 * A reusable progress bar that visualizes a 0–100 relevance score.
 */
export function ScoreBar({ score }: ScoreBarProps) {
  const finalPercentage = clampRelevanceScore(score);
  const [widthStep, setWidthStep] = useState(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setWidthStep(Math.round(finalPercentage / 5));
    });
    return () => cancelAnimationFrame(raf);
  }, [finalPercentage]);

  const colorClass = finalPercentage >= 80 ? 'bg-amber-500' : 'bg-amber-400/60';
  const widthClass = WIDTH_CLASS[widthStep] ?? 'w-0';

  return (
    <div className="w-full">
      <div className="flex justify-end mb-1">
        <span className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">
          {finalPercentage}% Match
        </span>
      </div>
      <div className="h-1 w-full bg-gray-200/50 rounded-full overflow-hidden">
        <div className={`h-full ${colorClass} ${widthClass} rounded-full transition-all duration-1000 ease-out`} />
      </div>
    </div>
  );
}
