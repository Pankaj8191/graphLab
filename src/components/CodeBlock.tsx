import { Fragment, useEffect, useMemo, useRef, type ReactNode } from 'react';

interface CodeBlockProps {
  code: string;
  activeLine: number | null;
}

const KEYWORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'return',
  'continue',
  'break',
  'struct',
  'const',
  'bool',
  'true',
  'false',
  'void',
  'auto',
  'min',
  'max',
  'swap',
  'sort',
  'reverse',
  'iota',
]);

const TYPES = new Set([
  'int',
  'long',
  'char',
  'vector',
  'pair',
  'priority_queue',
  'queue',
  'deque',
  'greater',
  'size_t',
]);

const TOKEN_PATTERN = /\/\/.*$|"(?:[^"\\]|\\.)*"|\b\d+\b|\b[A-Za-z_]\w*\b|[^\sA-Za-z0-9_]+|\s+/g;

function highlightLine(line: string): ReactNode[] {
  const tokens = line.match(TOKEN_PATTERN) ?? [line];
  return tokens.map((token, index) => {
    let className = 'text-zinc-300';
    if (token.startsWith('//')) className = 'italic text-emerald-300/45';
    else if (token.startsWith('"')) className = 'text-amber-200';
    else if (/^\d+$/.test(token)) className = 'text-amber-300';
    else if (KEYWORDS.has(token)) className = 'text-violet-300';
    else if (TYPES.has(token)) className = 'text-sky-300';
    else if (/^[A-Za-z_]\w*$/.test(token)) className = 'text-zinc-200';
    else if (/^\s+$/.test(token)) return <Fragment key={index}>{token}</Fragment>;
    else className = 'text-zinc-500';
    return (
      <span key={index} className={className}>
        {token}
      </span>
    );
  });
}

export default function CodeBlock({ code, activeLine }: CodeBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => code.split('\n'), [code]);

  useEffect(() => {
    const container = containerRef.current;
    const row = activeRef.current;
    if (!container || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    const visibleTop = container.scrollTop;
    const visibleBottom = visibleTop + container.clientHeight;
    if (top < visibleTop + 12) {
      container.scrollTop = Math.max(0, top - 12);
    } else if (bottom > visibleBottom - 12) {
      container.scrollTop = bottom - container.clientHeight + 12;
    }
  }, [activeLine, code]);

  return (
    <div ref={containerRef} className="h-full overflow-auto bg-[#090a0d]">
      <div className="min-w-max py-3 font-mono text-[11.5px] leading-5">
        {lines.map((line, index) => {
          const lineNumber = index + 1;
          const isActive = activeLine === lineNumber;
          return (
            <div
              key={lineNumber}
              ref={isActive ? activeRef : undefined}
              className={`flex w-max min-w-full border-l-2 transition-colors ${
                isActive ? 'border-cyan-400 bg-cyan-500/[0.085]' : 'border-transparent'
              }`}
            >
              <span
                className={`w-11 shrink-0 select-none pr-3 text-right text-[10.5px] tabular-nums ${
                  isActive ? 'font-semibold text-cyan-300' : 'text-zinc-600'
                }`}
              >
                {lineNumber}
              </span>
              <span className="whitespace-pre pr-6">{line.length > 0 ? highlightLine(line) : ' '}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
