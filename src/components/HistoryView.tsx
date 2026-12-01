import { useState } from 'react';
import { CheckCircle2, FileText, Trash2, XCircle } from 'lucide-react';
import { CERTIFICATIONS } from '../data/syllabus';
import { AttemptRecord, CertId } from '../types/exam';
import { formatDurationClock } from '../utils/examEngine';

interface HistoryViewProps {
  attempts: AttemptRecord[];
  onOpenAnswerSheet: (attempt: AttemptRecord) => void;
  onDeleteAttempt: (attemptId: string) => void;
  onClearAll: () => void;
  onGoToExams: () => void;
}

export function HistoryView({
  attempts,
  onOpenAnswerSheet,
  onDeleteAttempt,
  onClearAll,
  onGoToExams,
}: HistoryViewProps) {
  const [certFilter, setCertFilter] = useState<CertId | 'all'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const visible =
    certFilter === 'all'
      ? attempts
      : attempts.filter((a) => a.certId === certFilter);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Attempt History & Saved Answer Sheets
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Reopen any completed exam or lab to review incorrect answers, explanations, and solution commands.
          </p>
        </div>

        {attempts.length > 0 && (
          <div className="shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
              >
                Clear History
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600">Erase all attempts?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 bg-red-700 text-white font-semibold rounded cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 border border-slate-300 rounded text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cert filter */}
      <div className="mt-5 flex items-center gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
        {(
          [
            { id: 'all', label: `All (${attempts.length})` },
            { id: 'terraform', label: 'Terraform' },
            { id: 'aws-saa', label: 'AWS SAA-C03' },
            { id: 'cka', label: 'CKA' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCertFilter(tab.id)}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              certFilter === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 bg-white border border-slate-200 rounded-lg p-10 text-center">
          <h2 className="font-display text-base font-bold text-slate-900">
            No exam attempts found
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Your submitted exams and time-boxed labs are saved locally in your browser so you can review answer sheets anytime.
          </p>
          <button
            type="button"
            onClick={onGoToExams}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
          >
            Go to Exams
          </button>
        </div>
      ) : (
        <div className="mt-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium">Exam / Lab</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-4 font-medium text-right">Duration</th>
                  <th className="py-3 px-4 font-medium">Result</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {visible.map((att) => {
                  const cert = CERTIFICATIONS[att.certId];
                  return (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{att.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {cert.shortName} · {att.mode === 'exam' ? 'Timed Exam' : 'Practice'} · {att.correctItems}/{att.totalItems} correct
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {new Date(att.completedAt).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {att.scaledScore ? `${att.scaledScore}/1000` : `${att.scorePercent}%`}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatDurationClock(att.durationSeconds)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            att.passed ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {att.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {att.passed ? 'PASS' : 'FAIL'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenAnswerSheet(att)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            Answer Sheet
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAttempt(att.id)}
                            aria-label={`Delete attempt ${att.title}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}
