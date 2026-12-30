'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpDown,
  ExternalLink,
  FileDown,
  Flag,
  Loader2,
  X,
} from 'lucide-react';
import {
  ROUND_EVENT_COLUMNS,
  ROUND_EVENT_COLUMN_HEADERS,
  parseTimeToSeconds,
  type RoundEventRow,
} from '@/lib/reports/round-events';
import type { RoundSummary } from '@/lib/reports/round-summary';

interface DetailRow extends RoundEventRow {
  flagged: boolean;
}

interface RoundDetailResponse {
  video: {
    id: string;
    title: string;
    round: number;
    boxer1: string;
    boxer2: string;
    fightDate: string;
    archived: boolean;
    externalFightTitle: string | null;
    externalRoundId: string | null;
    fps: number;
    fightTitle: string;
  };
  rows: DetailRow[];
  count: number;
}

interface RoundEventsModalProps {
  round: RoundSummary;
  onClose: () => void;
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) return value.join(';') || '—';
  return String(value);
}

export function RoundEventsModal({ round, onClose }: RoundEventsModalProps) {
  const [detail, setDetail] = useState<RoundDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortDesc, setSortDesc] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Escape closes, body scroll is locked while the overlay is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  // Parent keys this component by videoId, so selection changes remount it.
  useEffect(() => {
    let cancelled = false;

    fetch(`/api/admin/reports/rounds/${encodeURIComponent(round.videoId)}/events`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load round events');
        return data as RoundDetailResponse;
      })
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load round events');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [round.videoId]);

  const rows = useMemo(() => detail?.rows ?? [], [detail]);
  const flaggedCount = useMemo(() => rows.filter((r) => r.flagged).length, [rows]);

  const visibleRows = useMemo(() => {
    const scoped = flaggedOnly ? rows.filter((r) => r.flagged) : [...rows];
    return scoped.sort((a, b) => {
      const diff =
        parseTimeToSeconds(String(a.startTime)) - parseTimeToSeconds(String(b.startTime));
      return sortDesc ? -diff : diff;
    });
  }, [rows, flaggedOnly, sortDesc]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="round-events-title"
        className="w-full max-w-6xl max-h-[90vh] bg-surface border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-6 border-b border-border shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 id="round-events-title" className="text-lg font-medium text-foreground truncate">
                {round.title}
              </h2>
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded border bg-blue-500/10 text-blue-400 border-blue-500/20">
                R{round.round}
              </span>
              {round.archived && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded border uppercase bg-zinc-500/10 text-zinc-400 border-zinc-500/20">
                  Archived
                </span>
              )}
            </div>
            <p className="text-sm text-foreground-tertiary mt-1">
              {round.boxer1} vs {round.boxer2} · {detail ? detail.count : round.eventCount} events
              {round.fightDate ? ` · ${round.fightDate}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/api/admin/export-events/round?videoId=${encodeURIComponent(round.videoId)}`}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-500/80 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <FileDown size={15} />
              Download CSV
            </a>
            <Link
              href={`/workspace?videoId=${encodeURIComponent(round.videoId)}`}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-border text-foreground text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              <ExternalLink size={15} />
              Open workspace
            </Link>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close round detail"
              className="p-2 hover:bg-white/10 rounded-lg text-foreground-secondary hover:text-foreground transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col">
          {loading && (
            <div className="flex items-center justify-center gap-2 text-sm text-foreground-secondary py-16">
              <Loader2 size={16} className="animate-spin" />
              Loading events...
            </div>
          )}

          {error && (
            <div className="m-6 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm flex items-start gap-2">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          {!loading && !error && detail && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-border/50 shrink-0">
                <span className="text-xs text-foreground-secondary">
                  Showing {visibleRows.length} of {rows.length} events
                </span>
                <div className="flex items-center gap-2">
                  {flaggedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFlaggedOnly((v) => !v)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        flaggedOnly
                          ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                          : 'bg-white/5 border-border text-foreground-secondary hover:text-foreground'
                      }`}
                    >
                      <Flag size={12} />
                      Flagged only ({flaggedCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSortDesc((v) => !v)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-border rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    <ArrowUpDown size={12} />
                    {sortDesc ? 'Latest first' : 'Earliest first'}
                  </button>
                </div>
              </div>

              {visibleRows.length === 0 ? (
                <div className="m-6 border border-dashed border-border rounded-lg p-10 text-center text-sm text-foreground-secondary">
                  {rows.length === 0
                    ? 'This round has no events tagged yet.'
                    : 'No flagged events in this round.'}
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-auto">
                  <table className="min-w-max w-full text-left text-xs">
                    <thead>
                      <tr className="text-foreground-secondary">
                        <th className="sticky top-0 z-10 bg-surface px-3 py-2 font-semibold uppercase tracking-wider whitespace-nowrap border-b border-border">
                          Flag
                        </th>
                        {ROUND_EVENT_COLUMNS.map((col) => (
                          <th
                            key={col}
                            className="sticky top-0 z-10 bg-surface px-3 py-2 font-semibold uppercase tracking-wider whitespace-nowrap border-b border-border"
                          >
                            {ROUND_EVENT_COLUMN_HEADERS[col]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row) => (
                        <tr key={String(row.id)} className="hover:bg-white/[0.03] transition-colors">
                          <td className="px-3 py-2 whitespace-nowrap border-t border-border/30">
                            {row.flagged ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                Flagged
                              </span>
                            ) : (
                              <span className="text-foreground-tertiary">—</span>
                            )}
                          </td>
                          {ROUND_EVENT_COLUMNS.map((col) => {
                            const text = formatCell(row[col]);
                            return (
                              <td
                                key={col}
                                className={`px-3 py-2 whitespace-nowrap border-t border-border/30 ${
                                  text === '—'
                                    ? 'text-foreground-tertiary'
                                    : 'text-foreground-secondary'
                                }`}
                              >
                                {text}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
