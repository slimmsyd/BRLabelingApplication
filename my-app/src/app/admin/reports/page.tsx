'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Flag,
  Loader2,
  Search,
  Table2,
} from 'lucide-react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { isAdminOrQCUser } from '@/lib/permissions';
import type { RoundSummary } from '@/lib/reports/round-summary';
import { RoundEventsDetail } from '@/components/reports/RoundEventsDetail';

const STATUS_CLASS: Record<string, string> = {
  ASSIGNED: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  IN_PROGRESS: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  SUBMITTED: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  REVIEWED: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  COMPLETED: 'text-emerald-300 bg-emerald-400/15 border-emerald-400/20',
};

const LABEL_TYPE_CLASS: Record<string, string> = {
  OFFENSE: 'text-sky-300 bg-sky-500/10 border-sky-500/20',
  DEFENSE: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/20',
  FOOTWORK: 'text-purple-300 bg-purple-500/10 border-purple-500/20',
  PUNCH_TAG: 'text-accent-primary bg-accent-primary/10 border-accent-primary/20',
};

function StatusChip({ status }: { status: string }) {
  const cls = STATUS_CLASS[status] ?? 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20';
  return (
    <span
      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border whitespace-nowrap ${cls}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export default function AdminReportsPage() {
  const router = useRouter();
  const { user, isLoading: loadingUser, error: userError } = useCurrentUser();
  const canView = isAdminOrQCUser(user);

  const [rounds, setRounds] = useState<RoundSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [fightFilter, setFightFilter] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const loading = rounds === null && error === null;

  useEffect(() => {
    if (userError) router.push('/login');
  }, [userError, router]);

  useEffect(() => {
    if (!canView) return;
    let cancelled = false;

    fetch('/api/admin/reports/rounds', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load reports');
        return data as { rounds: RoundSummary[] };
      })
      .then((data) => {
        if (!cancelled) setRounds(data.rounds ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load reports');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canView]);

  useEffect(() => {
    if (!selectedVideoId) return;
    detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selectedVideoId]);

  const roundsList = useMemo(() => rounds ?? [], [rounds]);

  const fights = useMemo(
    () =>
      [...new Set(roundsList.map((r) => r.fightTitle))].sort((a, b) => a.localeCompare(b)),
    [roundsList]
  );

  const filteredRounds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roundsList.filter((r) => {
      if (fightFilter && r.fightTitle !== fightFilter) return false;
      if (!q) return true;
      return [
        r.fightTitle,
        r.title,
        r.boxer1,
        r.boxer2,
        r.labelers.join(' '),
        r.statuses.join(' '),
        r.labelTypes.join(' '),
      ].some((value) => value.toLowerCase().includes(q));
    });
  }, [roundsList, fightFilter, search]);

  const selectedRound = selectedVideoId
    ? roundsList.find((r) => r.videoId === selectedVideoId) ?? null
    : null;

  if (loadingUser) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground">
        <Loader2 className="animate-spin text-accent-primary" size={32} />
      </div>
    );
  }

  if (userError || !user) return null;

  if (!canView) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="bg-surface border border-border rounded-xl p-6 max-w-md text-center space-y-3">
          <AlertTriangle className="mx-auto text-amber-400" size={24} />
          <h1 className="text-lg font-medium">Admin or QC access required</h1>
          <p className="text-sm text-foreground-tertiary">
            The reports dashboard is only available to admin and quality control accounts.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-border rounded-lg text-sm transition-colors"
          >
            <ArrowLeft size={14} />
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <div className="p-6 border-b border-border/50">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link
            href="/"
            className="p-2 -ml-2 hover:bg-white/5 rounded-full text-foreground-secondary hover:text-foreground transition-colors"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Table2 size={22} className="text-accent-primary" />
              Fights &amp; Tables
            </h1>
            <p className="text-sm text-foreground-tertiary mt-1">
              Browse every round and inspect its labeled events — no CSV download needed.
            </p>
          </div>
        </div>
      </div>

      <main className="flex-1 p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-tertiary pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search fights, boxers, labelers..."
                className="w-full bg-surface/50 border border-border/50 rounded-lg p-3 pl-9 text-sm text-foreground placeholder-foreground-tertiary focus:outline-none focus:border-accent-primary/50"
              />
            </div>
            <select
              value={fightFilter}
              onChange={(e) => setFightFilter(e.target.value)}
              className="bg-surface/50 border border-border/50 rounded-lg p-3 text-sm text-foreground focus:outline-none focus:border-accent-primary/50 cursor-pointer max-w-full"
            >
              <option value="">All fights ({fights.length})</option>
              {fights.map((fight) => (
                <option key={fight} value={fight}>
                  {fight}
                </option>
              ))}
            </select>
            <span className="ml-auto text-sm text-foreground-tertiary whitespace-nowrap">
              {filteredRounds.length} {filteredRounds.length === 1 ? 'round' : 'rounds'}
            </span>
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-sm text-foreground-secondary py-10 justify-center">
              <Loader2 size={16} className="animate-spin" />
              Loading rounds...
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm flex items-start gap-2">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          {!loading && !error && (
            <div className="overflow-x-auto bg-surface/30 border border-border/50 rounded-xl">
              <table className="w-full text-left text-sm min-w-[900px]">
                <thead>
                  <tr className="bg-white/5 text-foreground-secondary text-[11px] uppercase tracking-wider">
                    <th className="px-4 py-3 font-semibold">Fight</th>
                    <th className="px-4 py-3 font-semibold">Round</th>
                    <th className="px-4 py-3 font-semibold">Events</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Label types</th>
                    <th className="px-4 py-3 font-semibold">Labelers</th>
                    <th className="px-4 py-3 font-semibold">Flagged</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRounds.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-sm text-foreground-secondary"
                      >
                        No rounds match these filters.
                      </td>
                    </tr>
                  ) : (
                    filteredRounds.map((round) => {
                      const isSelected = selectedVideoId === round.videoId;
                      return (
                        <tr
                          key={round.videoId}
                          tabIndex={0}
                          role="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedVideoId(round.videoId)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedVideoId(round.videoId);
                            }
                          }}
                          className={`border-t border-border/40 cursor-pointer transition-colors focus:outline-none focus:bg-accent-primary/10 ${
                            isSelected
                              ? 'bg-accent-primary/10 shadow-[inset_2px_0_0_0_var(--accent-primary)]'
                              : 'hover:bg-surface-hover/50'
                          }`}
                        >
                          <td className="px-4 py-3 align-top">
                            <div className="flex items-center gap-2">
                              <span className="text-foreground font-medium">
                                {round.fightTitle}
                              </span>
                              {round.archived && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
                                  Archived
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-foreground-tertiary mt-0.5">
                              {round.boxer1} vs {round.boxer2}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded border bg-blue-500/10 text-blue-400 border-blue-500/20">
                              R{round.round}
                            </span>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="text-foreground font-medium tabular-nums">
                              {round.eventCount}
                            </div>
                            <div className="text-[10px] text-foreground-tertiary mt-0.5 whitespace-nowrap">
                              {round.humanEventCount} human
                              {round.modelEventCount > 0
                                ? ` · ${round.modelEventCount} model`
                                : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {round.statuses.length === 0 ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border text-zinc-400 bg-zinc-500/10 border-zinc-500/20">
                                  Unassigned
                                </span>
                              ) : (
                                round.statuses.map((status) => (
                                  <StatusChip key={status} status={status} />
                                ))
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {round.labelTypes.length === 0 ? (
                                <span className="text-xs text-foreground-tertiary">—</span>
                              ) : (
                                round.labelTypes.map((labelType) => (
                                  <span
                                    key={labelType}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border whitespace-nowrap ${
                                      LABEL_TYPE_CLASS[labelType] ??
                                      'text-zinc-400 bg-zinc-500/10 border-zinc-500/20'
                                    }`}
                                  >
                                    {labelType.replace(/_/g, ' ')}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            {round.labelers.length === 0 ? (
                              <span className="text-xs text-foreground-tertiary">—</span>
                            ) : (
                              <span
                                className="text-xs text-foreground-secondary"
                                title={round.labelers.join(', ')}
                              >
                                {round.labelers.slice(0, 2).join(', ')}
                                {round.labelers.length > 2
                                  ? ` +${round.labelers.length - 2}`
                                  : ''}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top">
                            {round.flaggedCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400">
                                <Flag size={12} />
                                {round.flaggedCount}
                              </span>
                            ) : (
                              <span className="text-xs text-foreground-tertiary">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-xs text-foreground-secondary whitespace-nowrap">
                            {new Date(round.updatedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {selectedRound && (
            <div ref={detailRef} className="scroll-mt-6">
              <RoundEventsDetail
                key={selectedRound.videoId}
                round={selectedRound}
                onClose={() => setSelectedVideoId(null)}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
