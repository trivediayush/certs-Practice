import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  LayoutGrid,
  Strikethrough,
  XCircle,
} from 'lucide-react';
import { CERTIFICATIONS } from '../data/syllabus';
import {
  AttemptRecord,
  CertId,
  ExamMode,
  ExamQuestion,
  UserAnswerMap,
} from '../types/exam';
import {
  formatDurationClock,
  gradeMcqExam,
  gradeQuestion,
  isQuestionAnswered,
} from '../utils/examEngine';

interface McqExamConsoleProps {
  certId: CertId;
  mode: ExamMode;
  title: string;
  questions: ExamQuestion[];
  durationMinutes: number;
  instantFeedback: boolean;
  onComplete: (attempt: AttemptRecord) => void;
  onAbort: () => void;
}

export function McqExamConsole({
  certId,
  mode,
  title,
  questions,
  durationMinutes,
  instantFeedback,
  onComplete,
  onAbort,
}: McqExamConsoleProps) {
  const cert = CERTIFICATIONS[certId];
  const timeLimitSeconds = durationMinutes * 60;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<UserAnswerMap>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [struckOptions, setStruckOptions] = useState<Record<string, string[]>>({});
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [showNavigator, setShowNavigator] = useState(false);
  const [showReviewScreen, setShowReviewScreen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(timeLimitSeconds);

  const submittedRef = useRef(false);
  const startTimeRef = useRef(Date.now());

  const currentQuestion = questions[currentIndex];

  const handleFinalSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    );
    const attempt = gradeMcqExam({
      certId,
      mode,
      title,
      questions,
      answers,
      flaggedIds,
      durationSeconds: Math.min(elapsedSeconds, timeLimitSeconds),
      timeLimitSeconds,
    });
    onComplete(attempt);
  }, [answers, certId, flaggedIds, mode, onComplete, questions, timeLimitSeconds, title]);

  // Countdown timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (secondsRemaining === 0 && !submittedRef.current) {
      handleFinalSubmit();
    }
  }, [secondsRemaining, handleFinalSubmit]);

  // Keyboard shortcuts when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (showReviewScreen || showExitConfirm) return;
      if (e.key === 'ArrowRight' && currentIndex < questions.length - 1) {
        setCurrentIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setCurrentIndex((i) => i - 1);
      } else if (e.key.toLowerCase() === 'f' && currentQuestion) {
        setFlaggedIds((prev) => {
          const next = new Set(prev);
          if (next.has(currentQuestion.id)) next.delete(currentQuestion.id);
          else next.add(currentQuestion.id);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, currentQuestion, questions.length, showExitConfirm, showReviewScreen]);

  const toggleFlag = (qId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const toggleStrike = (qId: string, optId: string) => {
    setStruckOptions((prev) => {
      const current = prev[qId] ?? [];
      const exists = current.includes(optId);
      return {
        ...prev,
        [qId]: exists ? current.filter((x) => x !== optId) : [...current, optId],
      };
    });
  };

  const selectOption = (q: ExamQuestion, optId: string) => {
    setAnswers((prev) => {
      const existing = prev[q.id]?.selectedOptionIds ?? [];
      if (q.type === 'multiple') {
        const nextIds = existing.includes(optId)
          ? existing.filter((id) => id !== optId)
          : [...existing, optId];
        return { ...prev, [q.id]: { selectedOptionIds: nextIds } };
      }
      return { ...prev, [q.id]: { selectedOptionIds: [optId] } };
    });
  };

  const setTextAnswer = (qId: string, val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: { textAnswer: val },
    }));
  };

  const answeredCount = questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = flaggedIds.size;

  const isLowTime = secondsRemaining <= 300;
  const headerBg =
    cert.examStyle === 'pearson-vue-aws'
      ? 'bg-slate-900 text-white border-slate-800'
      : 'bg-slate-800 text-white border-slate-700';

  if (showReviewScreen) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className={`${headerBg} border-b px-4 sm:px-6 h-14 flex items-center justify-between gap-4`}>
          <div className="font-display font-semibold text-sm sm:text-base truncate">
            {title} — Exam Review
          </div>
          <div
            className={`flex items-center gap-2 font-mono text-sm font-semibold tabular-nums ${
              isLowTime ? 'text-amber-300' : 'text-white'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Time Remaining: {formatDurationClock(secondsRemaining)}</span>
          </div>
        </header>

        <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h1 className="font-display text-xl font-bold text-slate-900">
              Review Before Final Submission
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Click any question number below to return and modify your answer before grading.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-4 border-y border-slate-200 py-4 text-sm tabular-nums">
              <div>
                <div className="text-slate-500 text-xs">Answered</div>
                <div className="text-xl font-bold text-slate-900 mt-0.5">
                  {answeredCount} / {questions.length}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs">Unanswered</div>
                <div className={`text-xl font-bold mt-0.5 ${unansweredCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
                  {unansweredCount}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs">Flagged for Review</div>
                <div className="text-xl font-bold text-slate-900 mt-0.5">{flaggedCount}</div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-5 sm:grid-cols-10 gap-2">
              {questions.map((q, idx) => {
                const answered = isQuestionAnswered(q, answers[q.id]);
                const flagged = flaggedIds.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowReviewScreen(false);
                    }}
                    className={`relative h-10 rounded border text-sm font-mono font-medium tabular-nums cursor-pointer transition-colors ${
                      answered
                        ? 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {idx + 1}
                    {flagged && (
                      <Flag
                        className="w-3 h-3 text-amber-600 fill-amber-500 absolute top-1 right-1"
                        aria-label="Flagged"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {unansweredCount > 0 && (
              <div className="mt-6 p-3.5 bg-amber-50 border border-amber-200 rounded-md flex items-center gap-2.5 text-sm text-amber-900">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  You have {unansweredCount} unanswered question{unansweredCount === 1 ? '' : 's'}. There is no penalty for guessing on the official exam.
                </span>
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowReviewScreen(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Return to Questions
              </button>

              <button
                type="button"
                onClick={handleFinalSubmit}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
              >
                Submit Exam & View Answer Sheet
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const currentDomain = cert.domains.find((d) => d.id === currentQuestion.domainId);
  const currentAnswer = answers[currentQuestion.id];
  const isFlagged = flaggedIds.has(currentQuestion.id);
  const isChecked = instantFeedback && checkedIds.has(currentQuestion.id);
  const instantGrade = isChecked
    ? gradeQuestion(currentQuestion, currentAnswer, isFlagged)
    : null;
  const struck = struckOptions[currentQuestion.id] ?? [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Official Testing Engine Top Bar */}
      <header className={`${headerBg} border-b px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sticky top-0 z-30`}>
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display font-semibold text-sm sm:text-base truncate">
            {title}
          </span>
          <span className="hidden md:inline text-xs text-slate-300 font-mono">
            {mode === 'exam' ? 'Timed Exam' : 'Practice'}
          </span>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
          <div className="text-xs sm:text-sm font-mono tabular-nums text-slate-200">
            Item {currentIndex + 1} of {questions.length}
          </div>

          <div
            data-testid="exam-timer"
            className={`flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
              isLowTime ? 'text-amber-300' : 'text-white'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>{formatDurationClock(secondsRemaining)}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer whitespace-nowrap"
          >
            Exit
          </button>
        </div>
      </header>

      {/* Secondary Exam Utility Bar (Pearson VUE / PSI style) */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs">
        <div className="text-slate-600 truncate">
          <span>
            {currentDomain ? `${currentDomain.code}: ${currentDomain.name}` : currentQuestion.objectiveCode}
          </span>
          <span className="mx-2 text-slate-300">·</span>
          <span className="font-mono">{answeredCount}/{questions.length} answered</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => toggleFlag(currentQuestion.id)}
            aria-pressed={isFlagged}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isFlagged
                ? 'bg-amber-50 border-amber-400 text-amber-900'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Flag className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-500 text-amber-600' : ''}`} aria-hidden="true" />
            {isFlagged ? 'Flagged' : 'Flag for Review'}
          </button>

          <button
            type="button"
            onClick={() => setShowNavigator((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium cursor-pointer whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            Navigator
          </button>

          <button
            type="button"
            onClick={() => setShowReviewScreen(true)}
            className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer whitespace-nowrap"
          >
            Review & Submit
          </button>
        </div>
      </div>

      {/* Main Content + Optional Navigator Sidebar */}
      <div className="flex-1 flex max-w-6xl w-full mx-auto">
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-4xl">
          <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-7">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span>
                {currentQuestion.type === 'multiple'
                  ? `Multiple Response — Select ${currentQuestion.selectCount ?? currentQuestion.correctOptionIds?.length ?? 2}`
                  : currentQuestion.type === 'fill_blank'
                  ? 'Fill in the Blank'
                  : currentQuestion.type === 'true_false'
                  ? 'True / False'
                  : 'Single Response'}
              </span>
            </div>

            <div className="mt-5 text-[15px] sm:text-base leading-relaxed text-slate-900 font-normal">
              {currentQuestion.prompt}
            </div>

            {currentQuestion.codeSnippet && (
              <pre className="mt-4 p-4 bg-slate-900 text-slate-100 rounded-md text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed">
                <code>{currentQuestion.codeSnippet}</code>
              </pre>
            )}

            {/* Answer Controls */}
            <div className="mt-6">
              {currentQuestion.type === 'fill_blank' ? (
                <div>
                  <label
                    htmlFor="fill-blank-answer"
                    className="block text-xs font-medium text-slate-600 mb-2"
                  >
                    Enter exact command or keyword:
                  </label>
                  <input
                    id="fill-blank-answer"
                    type="text"
                    value={currentAnswer?.textAnswer ?? ''}
                    onChange={(e) => setTextAnswer(currentQuestion.id, e.target.value)}
                    placeholder={currentQuestion.placeholder ?? 'Type your answer...'}
                    autoComplete="off"
                    className="w-full max-w-md px-3.5 py-2.5 font-mono text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                  />
                </div>
              ) : (
                <fieldset className="space-y-2.5">
                  <legend className="sr-only">Answer choices</legend>
                  {(currentQuestion.options ?? []).map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const isSelected = (currentAnswer?.selectedOptionIds ?? []).includes(opt.id);
                    const isStruck = struck.includes(opt.id);
                    const isCorrectOpt = (currentQuestion.correctOptionIds ?? []).includes(opt.id);

                    let optionStyle = 'border-slate-200 bg-white hover:border-slate-400';
                    if (isChecked) {
                      if (isCorrectOpt) {
                        optionStyle = 'border-emerald-600 bg-emerald-50/70';
                      } else if (isSelected && !isCorrectOpt) {
                        optionStyle = 'border-red-600 bg-red-50/70';
                      }
                    } else if (isSelected) {
                      optionStyle = 'border-blue-700 bg-blue-50/60';
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`flex items-start gap-3 p-3.5 rounded-md border transition-colors ${optionStyle}`}
                      >
                        <label className="flex items-start gap-3 flex-1 cursor-pointer select-none">
                          <input
                            type={currentQuestion.type === 'multiple' ? 'checkbox' : 'radio'}
                            name={`q-${currentQuestion.id}`}
                            checked={isSelected}
                            onChange={() => selectOption(currentQuestion, opt.id)}
                            className="mt-1 w-4 h-4 text-blue-700 border-slate-400 focus:ring-blue-700 shrink-0"
                          />
                          <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 shrink-0">
                            {currentQuestion.type === 'true_false' ? '' : `${letter}.`}
                          </span>
                          <span
                            className={`text-sm sm:text-[15px] leading-snug text-slate-900 ${
                              isStruck ? 'line-through text-slate-400' : ''
                            }`}
                          >
                            {opt.text}
                          </span>
                        </label>

                        {currentQuestion.type !== 'true_false' && (
                          <button
                            type="button"
                            onClick={() => toggleStrike(currentQuestion.id, opt.id)}
                            title={isStruck ? 'Remove strikethrough' : 'Eliminate option (strikethrough)'}
                            aria-label={`Strikethrough option ${letter}`}
                            aria-pressed={isStruck}
                            className={`p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer ${
                              isStruck ? 'text-slate-700 bg-slate-100' : ''
                            }`}
                          >
                            <Strikethrough className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </fieldset>
              )}
            </div>

            {/* Practice Mode Immediate Check */}
            {instantFeedback && (
              <div className="mt-6 pt-4 border-t border-slate-100">
                {!isChecked ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCheckedIds((prev) => new Set(prev).add(currentQuestion.id))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Check Answer & Explanation
                  </button>
                ) : (
                  instantGrade && (
                    <div
                      className={`p-4 rounded-md border text-sm ${
                        instantGrade.isCorrect
                          ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                          : 'bg-red-50/70 border-red-200 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {instantGrade.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                            <span className="text-emerald-800">Correct</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-red-700" aria-hidden="true" />
                            <span className="text-red-800">
                              Incorrect
                              {currentQuestion.type === 'fill_blank'
                                ? ` — Expected: ${currentQuestion.acceptedAnswers?.join(' / ')}`
                                : ''}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-2 text-slate-700 leading-relaxed">
                        {currentQuestion.explanation}
                      </p>
                      {currentQuestion.wrongOptionNotes && (
                        <p className="mt-1.5 text-xs text-slate-600">
                          Why distractors are wrong: {currentQuestion.wrongOptionNotes}
                        </p>
                      )}
                      <div className="mt-2 text-xs text-slate-500">
                        Reference: {currentQuestion.docReference}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          {/* Bottom Prev / Next Bar */}
          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-md cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>

            <div className="text-xs text-slate-500 hidden sm:block">
              Tip: Use Left / Right arrow keys to navigate, F to flag
            </div>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowReviewScreen(true)}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                Review & Finish
              </button>
            )}
          </div>
        </main>

        {/* Collapsible Question Navigator Panel (responsive drawer on mobile/tablet, docked on lg+) */}
        {showNavigator && (
          <aside
            aria-label="Question navigator"
            className="fixed inset-y-0 right-0 z-40 w-72 border-l border-slate-200 bg-white p-4 shrink-0 shadow-xl overflow-y-auto lg:static lg:shadow-none lg:z-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Question Navigator
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {answeredCount}/{questions.length}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNavigator(false)}
                  aria-label="Close navigator"
                  className="lg:hidden text-xs text-slate-500 hover:text-slate-900 px-1.5 py-0.5 border border-slate-200 rounded cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {questions.map((q, idx) => {
                const answered = isQuestionAnswered(q, answers[q.id]);
                const flagged = flaggedIds.has(q.id);
                const isCurrent = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`relative h-9 rounded text-xs font-mono font-medium border tabular-nums cursor-pointer ${
                      isCurrent
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : answered
                        ? 'border-blue-200 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {idx + 1}
                    {flagged && (
                      <span
                        className="absolute top-0.5 right-0.5 w-1.5 h-1.5 bg-amber-500 rounded-full"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <div>Blue filled: Current question</div>
              <div>Light blue: Answered ({answeredCount})</div>
              <div>White: Unanswered ({unansweredCount})</div>
              <div>Amber mark: Flagged ({flaggedCount})</div>
            </div>
          </aside>
        )}
      </div>

      {/* Exit Confirmation Dialog */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-exam-heading"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <h2 id="exit-exam-heading" className="font-display text-lg font-bold text-slate-900">
              Exit Exam Session?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              You can submit now to grade your {answeredCount} answered question{answeredCount === 1 ? '' : 's'} and open the full answer sheet, or discard this session.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="px-3.5 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Continue Exam
              </button>
              <button
                type="button"
                onClick={onAbort}
                className="px-3.5 py-2 text-sm font-medium text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-md cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                Submit & Grade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
