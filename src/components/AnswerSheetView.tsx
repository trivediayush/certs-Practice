import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Flag,
  Printer,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { CERTIFICATIONS } from '../data/syllabus';
import { getLabById, getQuestionById } from '../data/questionBank';
import { AttemptRecord } from '../types/exam';
import { formatDurationClock } from '../utils/examEngine';

interface AnswerSheetViewProps {
  attempt: AttemptRecord;
  onBack: () => void;
  onRetakeMissed?: (questionIds: string[]) => void;
  onRetakeFull?: () => void;
}

type ReviewFilter = 'all' | 'incorrect' | 'flagged' | 'unanswered';

export function AnswerSheetView({
  attempt,
  onBack,
  onRetakeMissed,
  onRetakeFull,
}: AnswerSheetViewProps) {
  const cert = CERTIFICATIONS[attempt.certId];
  const isLab = attempt.kind !== 'mcq';

  // Default to Incorrect Only if user failed so they immediately see what to study!
  const [filter, setFilter] = useState<ReviewFilter>(
    !attempt.passed ? 'incorrect' : 'all'
  );
  const [domainFilter, setDomainFilter] = useState<string>('all');

  const missedQuestionIds = (attempt.questionResults ?? [])
    .filter((r) => !r.isCorrect)
    .map((r) => r.questionId);

  const filteredQuestions = (attempt.questionResults ?? []).filter((r) => {
    if (domainFilter !== 'all' && r.domainId !== domainFilter) return false;
    if (filter === 'incorrect') return !r.isCorrect;
    if (filter === 'flagged') return r.flagged;
    if (filter === 'unanswered') return r.isUnanswered;
    return true;
  });

  const filteredLabs = (attempt.labResults ?? []).filter((r) => {
    if (domainFilter !== 'all' && r.domainId !== domainFilter) return false;
    if (filter === 'incorrect') return !r.passed;
    if (filter === 'flagged') return r.flagged;
    return true;
  });

  const weakDomains = attempt.domainBreakdown.filter(
    (d) => d.percentage < cert.passingPercent
  );

  const handleDownloadMarkdown = () => {
    const lines: string[] = [
      `# ${attempt.title} — Answer Sheet & Study Notes`,
      `Date: ${new Date(attempt.completedAt).toLocaleString()}`,
      `Result: ${attempt.passed ? 'PASS' : 'FAIL'} — ${attempt.scorePercent}%${
        attempt.scaledScore ? ` (Scaled: ${attempt.scaledScore}/1000)` : ''
      } (Threshold: ${attempt.passingThresholdLabel})`,
      '',
      '## Domain Breakdown',
      ...attempt.domainBreakdown.map(
        (d) => `- ${d.domainCode}. ${d.domainName}: ${d.correct}/${d.total} (${d.percentage}%)`
      ),
      '',
      '## Detailed Answer Sheet',
    ];

    if (!isLab && attempt.questionResults) {
      attempt.questionResults.forEach((r, idx) => {
        const q = getQuestionById(r.questionId);
        if (!q) return;
        lines.push(`### Q${idx + 1}. [${r.isCorrect ? 'CORRECT' : 'INCORRECT'}] ${q.prompt}`);
        if (q.type === 'fill_blank') {
          lines.push(`- Your Answer: ${r.userTextAnswer || '(Unanswered)'}`);
          lines.push(`- Correct Answer: ${q.acceptedAnswers?.join(' / ')}`);
        } else {
          const optMap = new Map((q.options ?? []).map((o) => [o.id, o.text]));
          lines.push(
            `- Your Answer: ${
              r.userSelectedOptionIds.length
                ? r.userSelectedOptionIds.map((id) => optMap.get(id) ?? id).join(' | ')
                : '(Unanswered)'
            }`
          );
          lines.push(
            `- Correct Answer: ${r.correctOptionIds
              .map((id) => optMap.get(id) ?? id)
              .join(' | ')}`
          );
        }
        lines.push(`- Explanation: ${q.explanation}`);
        lines.push(`- Reference: ${q.docReference}`);
        lines.push('');
      });
    } else if (isLab && attempt.labResults) {
      attempt.labResults.forEach((r, idx) => {
        const task = getLabById(r.taskId);
        lines.push(`### Task ${idx + 1}. [${r.passed ? 'PASS' : 'FAIL'} ${r.scorePercent}%] ${r.title}`);
        if (task) {
          lines.push('Solution Commands:');
          lines.push('```bash');
          lines.push(...task.solutionCommands);
          lines.push('```');
          lines.push(`Explanation: ${task.explanation}`);
          lines.push('');
        }
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${attempt.certId}-answer-sheet.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Dashboard
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!isLab && missedQuestionIds.length > 0 && onRetakeMissed && (
            <button
              type="button"
              onClick={() => onRetakeMissed(missedQuestionIds)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Retake Missed ({missedQuestionIds.length})
            </button>
          )}
          {onRetakeFull && (
            <button
              type="button"
              onClick={onRetakeFull}
              className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Retake Exam
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export .md
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      {/* Verdict Summary Card */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500">
              <span>{cert.fullName}</span>
              <span className="mx-2 text-slate-300">·</span>
              <span>{new Date(attempt.completedAt).toLocaleString()}</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
              {attempt.title} — Official Answer Sheet
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {attempt.passed ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-700" aria-hidden="true" />
            ) : (
              <XCircle className="w-6 h-6 text-red-700" aria-hidden="true" />
            )}
            <span
              data-testid="exam-verdict"
              className={`font-display text-lg font-bold ${
                attempt.passed ? 'text-emerald-800' : 'text-red-800'
              }`}
            >
              {attempt.passed ? 'PASSED' : 'FAILED — REVIEW REQUIRED'}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
          <div>
            <div className="text-xs text-slate-500">Final Score</div>
            <div className="mt-0.5 text-2xl font-bold text-slate-900 font-mono">
              {attempt.scaledScore ? `${attempt.scaledScore} / 1000` : `${attempt.scorePercent}%`}
            </div>
            {attempt.scaledScore && (
              <div className="text-xs text-slate-500">{attempt.scorePercent}% raw accuracy</div>
            )}
          </div>

          <div>
            <div className="text-xs text-slate-500">Passing Threshold</div>
            <div className="mt-0.5 text-2xl font-bold text-slate-900 font-mono">
              {attempt.passingThresholdLabel}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">{isLab ? 'Tasks Passed' : 'Correct Answers'}</div>
            <div className="mt-0.5 text-2xl font-bold text-slate-900 font-mono">
              {attempt.correctItems} / {attempt.totalItems}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Time Used</div>
            <div className="mt-0.5 text-2xl font-bold text-slate-900 font-mono">
              {formatDurationClock(attempt.durationSeconds)}
            </div>
            <div className="text-xs text-slate-500">
              of {formatDurationClock(attempt.timeLimitSeconds)} limit
            </div>
          </div>
        </div>

        {/* Domain Performance Table */}
        {attempt.domainBreakdown.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-200">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Domain Performance Breakdown
              {weakDomains.length > 0 && (
                <span className="ml-2 font-normal text-red-700">
                  ({weakDomains.length} domain{weakDomains.length === 1 ? '' : 's'} below passing score)
                </span>
              )}
            </h2>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-4 font-medium">Syllabus Domain</th>
                    <th className="py-2 pr-4 font-medium text-right">Score</th>
                    <th className="py-2 pr-4 font-medium w-44">Accuracy</th>
                    <th className="py-2 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {attempt.domainBreakdown.map((d) => {
                    const meets = d.percentage >= cert.passingPercent;
                    return (
                      <tr key={d.domainId}>
                        <td className="py-2.5 pr-4 text-slate-900 font-medium">
                          {d.domainCode}. {d.domainName}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-slate-700">
                          {d.correct}/{d.total} ({d.percentage}%)
                        </td>
                        <td className="py-2.5 pr-4">
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${meets ? 'bg-emerald-600' : 'bg-red-600'}`}
                              style={{ width: `${d.percentage}%` }}
                            />
                          </div>
                        </td>
                        <td
                          className={`py-2.5 text-right text-xs font-semibold ${
                            meets ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {meets ? 'Meets Standard' : 'Needs Study'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Answer Sheet Filters */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
          {(
            [
              { id: 'all', label: `All (${attempt.totalItems})` },
              {
                id: 'incorrect',
                label: `Incorrect (${attempt.totalItems - attempt.correctItems})`,
              },
              { id: 'flagged', label: 'Flagged' },
              ...(!isLab ? [{ id: 'unanswered' as const, label: 'Unanswered' }] : []),
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span>Domain:</span>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="all">All Domains</option>
            {attempt.domainBreakdown.map((d) => (
              <option key={d.domainId} value={d.domainId}>
                {d.domainCode}. {d.domainName}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Detailed Question Answer Sheet */}
      {!isLab && (
        <div className="mt-4 space-y-4">
          {filteredQuestions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
              No questions match this filter. Switch to &quot;All&quot; to inspect every question and explanation.
            </div>
          ) : (
            filteredQuestions.map((res) => {
              const q = getQuestionById(res.questionId);
              if (!q) return null;
              const qIndex = (attempt.questionResults ?? []).findIndex(
                (item) => item.questionId === res.questionId
              );
              const domain = cert.domains.find((d) => d.id === q.domainId);

              return (
                <article
                  key={res.questionId}
                  className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-semibold text-slate-900">Q{qIndex + 1}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">
                        {domain ? `${domain.code}. ${domain.name}` : q.objectiveCode}
                      </span>
                      {res.flagged && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <Flag className="w-3 h-3" aria-hidden="true" />
                            Flagged
                          </span>
                        </>
                      )}
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        res.isCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {res.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {res.isCorrect
                          ? 'Correct'
                          : res.isUnanswered
                          ? 'Unanswered'
                          : 'Incorrect'}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3.5 text-sm sm:text-[15px] text-slate-900 leading-relaxed font-medium">
                    {q.prompt}
                  </p>

                  {q.codeSnippet && (
                    <pre className="mt-3 p-3.5 bg-slate-900 text-slate-100 rounded text-xs font-mono overflow-x-auto">
                      <code>{q.codeSnippet}</code>
                    </pre>
                  )}

                  {q.type === 'fill_blank' ? (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                      <div className="p-3 rounded border border-slate-200 bg-slate-50">
                        <div className="text-slate-500 font-sans mb-1">Your Answer</div>
                        <div className={res.isCorrect ? 'text-emerald-800 font-semibold' : 'text-red-700 font-semibold'}>
                          {res.userTextAnswer || '(Unanswered)'}
                        </div>
                      </div>
                      <div className="p-3 rounded border border-emerald-200 bg-emerald-50/50">
                        <div className="text-slate-500 font-sans mb-1">Accepted Answer</div>
                        <div className="text-emerald-900 font-semibold">
                          {q.acceptedAnswers?.join(' or ')}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2">
                      {(q.options ?? []).map((opt, oIdx) => {
                        const letter = String.fromCharCode(65 + oIdx);
                        const wasChosen = res.userSelectedOptionIds.includes(opt.id);
                        const isRight = res.correctOptionIds.includes(opt.id);

                        let rowClass = 'border-slate-200 bg-white text-slate-700';
                        if (isRight) {
                          rowClass = 'border-emerald-400 bg-emerald-50/70 text-slate-900 font-medium';
                        } else if (wasChosen && !isRight) {
                          rowClass = 'border-red-300 bg-red-50/70 text-slate-900';
                        }

                        return (
                          <div
                            key={opt.id}
                            className={`px-3.5 py-2.5 rounded border text-sm flex items-start justify-between gap-3 ${rowClass}`}
                          >
                            <div className="flex items-start gap-2.5">
                              {q.type !== 'true_false' && (
                                <span className="font-mono text-xs text-slate-500 mt-0.5">
                                  {letter}.
                                </span>
                              )}
                              <span>{opt.text}</span>
                            </div>
                            <div className="text-xs font-semibold shrink-0 whitespace-nowrap">
                              {isRight && wasChosen && (
                                <span className="text-emerald-800">Your Answer · Correct</span>
                              )}
                              {isRight && !wasChosen && (
                                <span className="text-emerald-800">Correct Answer</span>
                              )}
                              {!isRight && wasChosen && (
                                <span className="text-red-700">Your Answer</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Technical Explanation */}
                  <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-md text-sm space-y-1.5">
                    <div className="font-semibold text-slate-900 text-xs uppercase tracking-wide">
                      Explanation
                    </div>
                    <p className="text-slate-700 leading-relaxed">{q.explanation}</p>
                    {q.wrongOptionNotes && (
                      <p className="text-xs text-slate-600 pt-1">
                        Distractor analysis: {q.wrongOptionNotes}
                      </p>
                    )}
                    <div className="text-xs text-slate-500 pt-1">
                      Official Study Reference: {q.docReference}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Detailed Lab Answer Sheet */}
      {isLab && (
        <div className="mt-4 space-y-4">
          {filteredLabs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
              No lab tasks match this filter. Switch to &quot;All&quot; to inspect every task solution.
            </div>
          ) : (
            filteredLabs.map((res, idx) => {
              const task = getLabById(res.taskId);
              return (
                <article
                  key={res.taskId}
                  className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        Task {idx + 1} · Weight {res.weightPct}%
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">
                        {res.title}
                      </h3>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${
                        res.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {res.passed ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {res.passed ? 'PASSED' : 'FAILED'} ({res.scorePercent}%)
                      </span>
                    </div>
                  </div>

                  {/* Rubric Checklist */}
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                    {res.checkResults.map((chk) => (
                      <div
                        key={chk.checkId}
                        className="px-3.5 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 text-slate-800">
                          {chk.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                          )}
                          <span>{chk.description}</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {chk.earnedPoints}/{chk.points} pts
                        </span>
                      </div>
                    ))}
                  </div>

                  {task && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3 text-sm">
                      <div>
                        <div className="text-xs font-semibold text-slate-900 uppercase tracking-wide mb-1.5">
                          Verified Solution Commands
                        </div>
                        <pre className="p-3 bg-slate-900 text-emerald-300 rounded text-xs font-mono overflow-x-auto">
                          {task.solutionCommands.join('\n')}
                        </pre>
                      </div>

                      {task.solutionManifest && (
                        <div>
                          <div className="text-xs font-semibold text-slate-900 uppercase tracking-wide mb-1.5">
                            Reference Manifest ({task.solutionManifest.filename})
                          </div>
                          <pre className="p-3 bg-slate-900 text-slate-100 rounded text-xs font-mono overflow-x-auto">
                            {task.solutionManifest.content}
                          </pre>
                        </div>
                      )}

                      <div>
                        <div className="text-xs font-semibold text-slate-900 uppercase tracking-wide mb-1">
                          Explanation
                        </div>
                        <p className="text-slate-700 leading-relaxed">{task.explanation}</p>
                        <div className="text-xs text-slate-500 mt-1.5">
                          Reference: {task.docReference}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </main>
  );
}
