import { ExternalLink } from 'lucide-react';
import {
  getPracticeProblems,
  type PracticeDifficulty,
} from '../engine/practice';
import type { AlgorithmId } from '../engine/types';

interface PracticeViewProps {
  algorithmId: AlgorithmId;
  algorithmName: string;
  solvedProblems: ReadonlySet<string>;
  onToggleSolved: (problemId: string) => void;
}

const DIFFICULTY_STYLES: Record<PracticeDifficulty, string> = {
  Easy: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  Medium: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  Hard: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
};

export default function PracticeView({
  algorithmId,
  algorithmName,
  solvedProblems,
  onToggleSolved,
}: PracticeViewProps) {
  const problems = getPracticeProblems(algorithmId);
  const solvedCount = problems.filter((problem) => solvedProblems.has(problem.id)).length;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <div className="section-label">Practice</div>
          <div className="mt-0.5 truncate text-[13px] font-medium text-zinc-200">{algorithmName}</div>
        </div>
        <span
          aria-live="polite"
          className="shrink-0 rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-1 font-mono text-[10.5px] text-zinc-400"
        >
          {solvedCount} / {problems.length} solved
        </span>
      </div>

      <div className="space-y-2.5 px-4 pb-6">
        {problems.map((problem) => {
          const isSolved = solvedProblems.has(problem.id);
          return (
            <article
              key={problem.id}
              className={`rounded-xl border p-3.5 transition-colors ${
                isSolved
                  ? 'border-emerald-500/25 bg-emerald-500/[0.045]'
                  : 'border-zinc-800/80 bg-[#090a0d] hover:border-zinc-700/80'
              }`}
            >
              <a
                href={problem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-start gap-1.5 rounded-sm text-[13px] font-medium leading-5 text-zinc-100 transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090a0d]"
              >
                <span className="break-words">
                  {problem.number}. {problem.title}
                </span>
                <ExternalLink
                  size={12}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-zinc-600 transition-colors group-hover:text-cyan-300"
                />
              </a>

              <div className="mt-2">
                <span
                  className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-4 ${DIFFICULTY_STYLES[problem.difficulty]}`}
                >
                  {problem.difficulty}
                </span>
              </div>

              <p className="mt-2 text-[12px] leading-5 text-zinc-400">{problem.hint}</p>

              <label className="mt-3 inline-flex w-fit cursor-pointer select-none items-center gap-2">
                <input
                  type="checkbox"
                  checked={isSolved}
                  onChange={() => onToggleSolved(problem.id)}
                  className="h-3.5 w-3.5 cursor-pointer rounded border-zinc-600 bg-zinc-900 accent-emerald-500"
                />
                <span
                  className={`text-[11.5px] font-medium transition-colors ${
                    isSolved ? 'text-emerald-300' : 'text-zinc-500'
                  }`}
                >
                  Solved
                </span>
              </label>
            </article>
          );
        })}
      </div>
    </div>
  );
}
