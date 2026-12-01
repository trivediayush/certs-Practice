import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CERTIFICATIONS, CERT_LIST } from '../data/syllabus';
import { AttemptRecord, CertId } from '../types/exam';
import { computeCertAnalytics } from '../utils/examEngine';

interface AnalyticsDashboardProps {
  attempts: AttemptRecord[];
  onDrillDomain: (certId: CertId, domainId: string) => void;
  onStartOfficialExam: (certId: CertId) => void;
  onOpenAttempt: (attempt: AttemptRecord) => void;
}

export function AnalyticsDashboard({
  attempts,
  onDrillDomain,
  onStartOfficialExam,
  onOpenAttempt,
}: AnalyticsDashboardProps) {
  const [selectedCert, setSelectedCert] = useState<CertId>('terraform');

  const cert = CERTIFICATIONS[selectedCert];
  const stats = computeCertAnalytics(selectedCert, attempts);

  const weakDomains = stats.domainMastery.filter(
    (d) => d.accuracyPct !== null && d.accuracyPct < cert.passingPercent
  );

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Performance Analytics
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Track exam readiness, score progression, pacing, and 2026 syllabus domain mastery across your attempts.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start sm:self-auto">
          {CERT_LIST.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCert(c.id)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                selectedCert === c.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {c.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Completed Attempts</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {stats.totalAttempts}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.passedAttempts} passed · Pass mark {cert.passingScoreLabel}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Best Score</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {stats.totalAttempts > 0 ? `${stats.bestScorePercent}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.latestScorePercent !== null
              ? `Latest: ${stats.latestScorePercent}%`
              : 'No runs recorded yet'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Average Score</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {stats.totalAttempts > 0 ? `${stats.averageScorePercent}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.totalAttempts > 0
              ? stats.averageScorePercent >= cert.passingPercent
                ? 'Exam-ready pace'
                : 'Below passing target'
              : 'Take a mock to benchmark'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Avg Pace</div>
          <div className="mt-1 text-2xl font-bold font-mono text-slate-900">
            {stats.avgSecondsPerItem > 0 ? `${stats.avgSecondsPerItem}s` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            per {cert.id === 'cka' ? 'lab task' : 'question'}
          </div>
        </div>
      </div>

      {stats.totalAttempts === 0 ? (
        <section className="mt-6 bg-white border border-slate-200 rounded-lg p-8 text-center">
          <h2 className="font-display text-lg font-bold text-slate-900">
            No {cert.shortName} attempts recorded yet
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Complete a timed mock exam, practice drill, or hands-on lab for {cert.shortName} to populate your score trend and domain mastery table.
          </p>
          <button
            type="button"
            onClick={() => onStartOfficialExam(selectedCert)}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
          >
            Start {cert.shortName} Mock Exam
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      ) : (
        <>
          {/* Score Progression Chart */}
          <section className="mt-6 bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Recent Score Progression ({cert.shortName})
              </h2>
              <span className="text-xs font-mono text-slate-500">
                Dashed line = {cert.passingPercent}% passing threshold
              </span>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 640 190"
                className="w-full max-w-3xl h-44"
                role="img"
                aria-label={`${cert.shortName} recent exam score progression chart`}
              >
                {/* Horizontal gridlines */}
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = 160 - (val / 100) * 140;
                  return (
                    <g key={val}>
                      <line x1="40" y1={y} x2="620" y2={y} stroke="#E2E8F0" strokeWidth="1" />
                      <text
                        x="32"
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {val}%
                      </text>
                    </g>
                  );
                })}

                {/* Passing line */}
                {(() => {
                  const passY = 160 - (cert.passingPercent / 100) * 140;
                  return (
                    <line
                      x1="40"
                      y1={passY}
                      x2="620"
                      y2={passY}
                      stroke="#1D4ED8"
                      strokeDasharray="4 4"
                      strokeWidth="1.5"
                    />
                  );
                })()}

                {/* Bars for each attempt */}
                {stats.recentScores.map((pt, idx) => {
                  const count = stats.recentScores.length;
                  const slotW = 560 / Math.max(count, 1);
                  const barW = Math.min(36, slotW * 0.55);
                  const x = 50 + idx * slotW + (slotW - barW) / 2;
                  const barH = Math.max(3, (pt.scorePercent / 100) * 140);
                  const y = 160 - barH;

                  return (
                    <g key={pt.attemptId}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx="3"
                        fill={pt.passed ? '#15803D' : '#DC2626'}
                      />
                      <text
                        x={x + barW / 2}
                        y={y - 5}
                        textAnchor="middle"
                        className="fill-slate-700 text-[10px] font-mono font-semibold"
                      >
                        {pt.scorePercent}%
                      </text>
                      <text
                        x={x + barW / 2}
                        y="178"
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-mono"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* 2026 Syllabus Domain Mastery Table */}
          <section className="mt-6 bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h2 className="font-display text-sm font-bold text-slate-900">
                2026 Syllabus Domain Mastery
              </h2>
              {weakDomains.length > 0 && (
                <span className="text-xs text-red-700 font-medium">
                  Focus areas below {cert.passingPercent}%: {weakDomains.length}
                </span>
              )}
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-4 font-medium">Domain</th>
                    <th className="py-2 pr-4 font-medium text-right">Exam Weight</th>
                    <th className="py-2 pr-4 font-medium text-right">Practiced</th>
                    <th className="py-2 pr-4 font-medium w-40">Accuracy</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {stats.domainMastery.map((d) => {
                    const isWeak =
                      d.accuracyPct !== null && d.accuracyPct < cert.passingPercent;
                    return (
                      <tr key={d.domainId} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {d.domainCode}. {d.domainName}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs text-slate-600">
                          {d.weightPct}%
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs text-slate-700">
                          {d.total > 0 ? `${d.correct}/${d.total}` : '0'}
                        </td>
                        <td className="py-3 pr-4">
                          {d.accuracyPct === null ? (
                            <span className="text-xs text-slate-400">Not tested</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    isWeak ? 'bg-red-600' : 'bg-emerald-600'
                                  }`}
                                  style={{ width: `${d.accuracyPct}%` }}
                                />
                              </div>
                              <span
                                className={`text-xs font-mono font-semibold w-9 text-right ${
                                  isWeak ? 'text-red-700' : 'text-emerald-700'
                                }`}
                              >
                                {d.accuracyPct}%
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          {selectedCert !== 'cka' ? (
                            <button
                              type="button"
                              onClick={() => onDrillDomain(selectedCert, d.domainId)}
                              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              Drill Domain
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onStartOfficialExam('cka')}
                              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              Practice CKA
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Latest Attempts Quick Links */}
          <section className="mt-6 bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="font-display text-sm font-bold text-slate-900 mb-3">
              Recent {cert.shortName} Answer Sheets
            </h2>
            <div className="divide-y divide-slate-100">
              {attempts
                .filter((a) => a.certId === selectedCert)
                .slice(0, 5)
                .map((att) => (
                  <div
                    key={att.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{att.title}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(att.completedAt).toLocaleString()} ·{' '}
                        <span className={att.passed ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                          {att.passed ? 'PASS' : 'FAIL'} ({att.scorePercent}%)
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAttempt(att)}
                      className="text-xs font-semibold text-blue-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Open Answer Sheet
                    </button>
                  </div>
                ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
