import { Info } from 'lucide-react';
import type { AuxList, AuxMatrix, AuxState, AuxTable, Tone } from '../engine/types';

const itemTone: Record<Tone, string> = {
  neutral: 'border-zinc-700/80 bg-zinc-900/80 text-zinc-300',
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
  active: 'border-cyan-400/70 bg-cyan-500/15 text-cyan-50 shadow-[0_0_20px_rgba(34,211,238,0.12)]',
  good: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
  warn: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
  bad: 'border-rose-500/45 bg-rose-500/10 text-rose-200',
};

const rowTone: Record<Tone, string> = {
  neutral: '',
  info: 'text-sky-100',
  active: 'bg-cyan-500/10 text-cyan-50',
  good: 'bg-emerald-500/[0.055] text-emerald-100',
  warn: 'bg-amber-500/[0.055] text-amber-100',
  bad: 'bg-rose-500/10 text-rose-100',
};

const valueTone: Record<Tone, string> = {
  neutral: 'text-zinc-100',
  info: 'text-sky-200',
  active: 'text-cyan-200',
  good: 'text-emerald-200',
  warn: 'text-amber-200',
  bad: 'text-rose-200',
};

const kindLabel: Record<AuxList['kind'], string> = {
  queue: 'queue',
  deque: 'deque',
  stack: 'stack',
  heap: 'min-heap',
  sorted: 'sorted',
  chips: 'list',
};

const matrixTone: Record<Tone, string> = {
  neutral: 'bg-transparent text-zinc-300',
  info: 'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-400/50',
  warn: 'bg-amber-500/20 text-amber-100 ring-1 ring-inset ring-amber-400/50',
  active: 'bg-cyan-500/15 text-cyan-50 ring-1 ring-inset ring-cyan-400/70',
  good: 'bg-emerald-500/20 text-emerald-100 ring-1 ring-inset ring-emerald-400/60',
  bad: 'bg-rose-500/20 text-rose-100 ring-1 ring-inset ring-rose-400/60',
};

function SectionHeader({ title, badge }: { title: string; badge?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">{title}</h3>
      {badge && (
        <span className="shrink-0 rounded border border-zinc-800 bg-zinc-900/80 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
          {badge}
        </span>
      )}
    </div>
  );
}

function ListView({ list }: { list: AuxList }) {
  return (
    <section>
      <SectionHeader title={list.title} badge={kindLabel[list.kind]} />
      <div className="rounded-xl border border-zinc-800/80 bg-[#090a0d] p-2">
        {list.items.length === 0 ? (
          <div className="flex h-10 items-center justify-center rounded-lg border border-dashed border-zinc-800 text-[11px] text-zinc-600">
            {list.emptyText ?? 'empty'}
          </div>
        ) : (
          <div className="flex flex-wrap items-stretch gap-1.5">
            {list.items.map((item, index) => {
              const isFocus =
                (list.kind === 'queue' || list.kind === 'deque' || list.kind === 'heap') && index === 0;
              const isTop = list.kind === 'stack' && index === list.items.length - 1;
              return (
                <div
                  key={`${item.value}-${index}`}
                  className={`relative inline-flex min-h-[38px] min-w-[38px] flex-col items-center justify-center rounded-lg border px-2.5 py-1.5 font-mono text-xs leading-4 transition-colors ${
                    itemTone[item.tone ?? 'neutral']
                  }`}
                  title={item.sub ? `${item.value} · ${item.sub}` : item.value}
                >
                  {(isFocus || isTop) && (
                    <span
                      className={`absolute -top-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${
                        isTop ? 'bg-fuchsia-300' : 'bg-cyan-300'
                      }`}
                    />
                  )}
                  <span className="whitespace-nowrap">{item.value}</span>
                  {item.sub && (
                    <span className="mt-0.5 whitespace-nowrap text-[9px] font-medium uppercase tracking-wide opacity-60">
                      {item.sub}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {list.note && <p className="mt-1.5 px-0.5 text-[11px] leading-4 text-zinc-500">{list.note}</p>}
    </section>
  );
}

function TableView({ table }: { table: AuxTable }) {
  return (
    <section>
      <SectionHeader title={table.title} badge="array" />
      <div className="overflow-x-auto rounded-xl border border-zinc-800/80 bg-[#090a0d]">
        <table className="w-full border-collapse font-mono text-[11.5px]">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-900/40">
              {table.columns.map((column, index) => (
                <th
                  key={`${column}-${index}`}
                  className="whitespace-nowrap px-2.5 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className={`border-b border-zinc-800/50 transition-colors last:border-b-0 ${
                  rowTone[row.tone ?? 'neutral']
                } ${row.active ? 'bg-cyan-500/10' : ''}`}
              >
                {row.cells.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    className={`whitespace-nowrap px-2.5 py-1.5 tabular-nums ${
                      cellIndex === 0 ? 'font-medium' : ''
                    } ${
                      row.active && cellIndex === 0
                        ? 'border-l-2 border-cyan-400 pl-2'
                        : 'border-l-2 border-transparent'
                    }`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.note && <p className="mt-1.5 px-0.5 text-[11px] leading-4 text-zinc-500">{table.note}</p>}
    </section>
  );
}

function MatrixView({ matrix }: { matrix: AuxMatrix }) {
  const rows = new Set(matrix.highlightRows ?? []);
  const cols = new Set(matrix.highlightCols ?? []);
  const cells = new Set((matrix.highlightCells ?? []).map(([r, c]) => `${r},${c}`));
  const n = matrix.values.length;

  return (
    <section>
      <SectionHeader title={matrix.title} badge={`${n} × ${n}`} />
      <div className="overflow-x-auto rounded-xl border border-zinc-800/80 bg-[#090a0d]">
        <table className="border-separate border-spacing-0 font-mono text-[11px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 h-8 min-w-[42px] border-b border-r border-zinc-800 bg-[#0d0e12] px-2 text-center text-[10px] font-medium text-zinc-600">
                i \ j
              </th>
              {matrix.colLabels.map((label, c) => (
                <th
                  key={`${label}-${c}`}
                  className={`h-8 min-w-[38px] border-b border-zinc-800 px-1.5 text-center font-semibold tabular-nums ${
                    cols.has(c) ? 'bg-amber-500/10 text-amber-200' : 'bg-[#0d0e12] text-zinc-500'
                  }`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.values.map((row, r) => (
              <tr key={r}>
                <th
                  className={`sticky left-0 z-10 h-8 min-w-[42px] border-r border-zinc-800 px-2 text-center font-semibold tabular-nums ${
                    rows.has(r) ? 'bg-cyan-500/10 text-cyan-200' : 'bg-[#0d0e12] text-zinc-500'
                  }`}
                >
                  {matrix.rowLabels[r]}
                </th>
                {row.map((value, c) => {
                  const key = `${r},${c}`;
                  const tone = matrix.cellTones?.[key];
                  const focus = cells.has(key);
                  const subtle = (rows.has(r) || cols.has(c)) && !tone;
                  return (
                    <td
                      key={c}
                      className={`h-8 min-w-[38px] border-b border-l border-zinc-800/50 px-1.5 text-center tabular-nums transition-colors ${
                        tone ? matrixTone[tone] : r === c ? 'text-zinc-400' : 'text-zinc-300'
                      } ${subtle ? 'bg-zinc-800/30' : ''} ${focus && tone === 'info' ? 'font-semibold' : ''}`}
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {matrix.note && <p className="mt-1.5 px-0.5 text-[11px] leading-4 text-zinc-500">{matrix.note}</p>}
    </section>
  );
}

export default function AuxView({ aux }: { aux: AuxState }) {
  const hasContent =
    (aux.stats && aux.stats.length > 0) ||
    (aux.lists && aux.lists.length > 0) ||
    (aux.tables && aux.tables.length > 0) ||
    (aux.matrices && aux.matrices.length > 0) ||
    Boolean(aux.note);

  if (!hasContent) {
    return <p className="text-xs text-zinc-500">No auxiliary state for this step.</p>;
  }

  return (
    <div className="space-y-5">
      {aux.stats && aux.stats.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {aux.stats.map((stat) => (
            <div
              key={stat.label}
              className="min-w-0 rounded-xl border border-zinc-800/80 bg-[#090a0d] px-3 py-2"
            >
              <div className="truncate text-[9.5px] font-semibold uppercase tracking-[0.13em] text-zinc-500">
                {stat.label}
              </div>
              <div
                className={`mt-1 break-words font-mono text-[12.5px] font-medium leading-4 ${
                  valueTone[stat.tone ?? 'neutral']
                }`}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {aux.lists?.map((list, index) => <ListView key={`${list.title}-${index}`} list={list} />)}
      {aux.tables?.map((table, index) => <TableView key={`${table.title}-${index}`} table={table} />)}
      {aux.matrices?.map((matrix, index) => (
        <MatrixView key={`${matrix.title}-${index}`} matrix={matrix} />
      ))}

      {aux.note && (
        <div className="flex items-start gap-2 rounded-lg border border-zinc-800/70 bg-zinc-900/30 px-3 py-2 text-[11px] leading-4 text-zinc-400">
          <Info size={13} className="mt-0.5 shrink-0 text-zinc-500" />
          <span>{aux.note}</span>
        </div>
      )}
    </div>
  );
}
