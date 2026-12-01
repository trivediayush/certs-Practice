import { useState } from 'react';
import { X } from 'lucide-react';
import { CERTIFICATIONS } from '../data/syllabus';
import { getQuestionsByCert } from '../data/questionBank';
import { CertId, ExamMode } from '../types/exam';

export interface CustomExamConfig {
  certId: CertId;
  mode: ExamMode;
  questionCount: number;
  domainIds: string[];
  durationMinutes: number;
  instantFeedback: boolean;
  shuffle: boolean;
}

interface ExamConfigModalProps {
  certId: CertId;
  onClose: () => void;
  onLaunch: (config: CustomExamConfig) => void;
}

export function ExamConfigModal({ certId, onClose, onLaunch }: ExamConfigModalProps) {
  const [activeCertId, setActiveCertId] = useState<CertId>(certId);
  const cert = CERTIFICATIONS[activeCertId];
  const allQuestions = getQuestionsByCert(activeCertId);

  const [mode, setMode] = useState<ExamMode>('practice');
  const [selectedDomains, setSelectedDomains] = useState<string[]>(
    cert.domains.map((d) => d.id)
  );
  const [questionCount, setQuestionCount] = useState<number>(20);
  const [instantFeedback, setInstantFeedback] = useState<boolean>(true);
  const [shuffle, setShuffle] = useState<boolean>(true);

  const switchCert = (nextCertId: CertId) => {
    setActiveCertId(nextCertId);
    setSelectedDomains(CERTIFICATIONS[nextCertId].domains.map((d) => d.id));
  };

  const matchingQuestions = allQuestions.filter((q) =>
    selectedDomains.includes(q.domainId)
  );
  const maxAvailable = matchingQuestions.length;
  const effectiveCount = Math.min(questionCount, maxAvailable);

  const recommendedMinutes = Math.max(
    5,
    Math.round((effectiveCount / cert.officialQuestionCount) * cert.durationMinutes)
  );

  const toggleDomain = (domainId: string) => {
    setSelectedDomains((prev) =>
      prev.includes(domainId)
        ? prev.filter((id) => id !== domainId)
        : [...prev, domainId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveCount === 0) return;
    onLaunch({
      certId: activeCertId,
      mode,
      questionCount: effectiveCount,
      domainIds: selectedDomains,
      durationMinutes: recommendedMinutes,
      instantFeedback: mode === 'practice' ? instantFeedback : false,
      shuffle,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-exam-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="custom-exam-title" className="font-display text-lg font-bold text-slate-900">
              Configure {cert.shortName} Session
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {allQuestions.length} total questions available in 2026 bank
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close configuration dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          <div>
            <span className="block text-sm font-semibold text-slate-900 mb-2">
              Certification Track
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
              {(['terraform', 'aws-saa'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchCert(id)}
                  className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded transition-colors cursor-pointer ${
                    activeCertId === id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {CERTIFICATIONS[id].shortName}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-900 mb-2">
              Session Mode
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setMode('practice');
                  setInstantFeedback(true);
                }}
                className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                  mode === 'practice'
                    ? 'border-blue-700 bg-blue-50/50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">Practice Mode</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Optional immediate explanations after each question + full answer sheet at the end.
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('exam');
                  setInstantFeedback(false);
                }}
                className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                  mode === 'exam'
                    ? 'border-blue-700 bg-blue-50/50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">Strict Exam Simulation</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Proctored countdown timer, no answers shown until final submission and review screen.
                </div>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="question-count-select" className="text-sm font-semibold text-slate-900">
                Question Count
              </label>
              <span className="text-xs text-slate-500 tabular-nums">
                Matching pool: {maxAvailable} questions · Time box: {recommendedMinutes} min
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[10, 20, 35, cert.officialQuestionCount, allQuestions.length]
                .filter((v, idx, arr) => arr.indexOf(v) === idx)
                .map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`px-3.5 py-2 text-sm font-medium rounded-md border tabular-nums cursor-pointer ${
                      questionCount === cnt
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {cnt === cert.officialQuestionCount
                      ? `${cnt} (Official)`
                      : cnt === allQuestions.length
                      ? `All (${cnt})`
                      : `${cnt} Q`}
                  </button>
                ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-slate-900">
                Syllabus Domains
              </span>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedDomains(cert.domains.map((d) => d.id))}
                  className="text-blue-700 hover:underline cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDomains([])}
                  className="text-slate-600 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-52 overflow-y-auto">
              {cert.domains.map((domain) => {
                const count = allQuestions.filter((q) => q.domainId === domain.id).length;
                const checked = selectedDomains.includes(domain.id);
                return (
                  <label
                    key={domain.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDomain(domain.id)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span className="truncate text-slate-800">
                        {domain.code}. {domain.name}
                      </span>
                    </span>
                    <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                      {count} Q · {domain.weightPct}%
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1 text-sm text-slate-700">
            {mode === 'practice' && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={instantFeedback}
                  onChange={(e) => setInstantFeedback(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700"
                />
                <span>Allow checking answer & explanation per question</span>
              </label>
            )}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffle}
                onChange={(e) => setShuffle(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700"
              />
              <span>Shuffle question order</span>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={effectiveCount === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
            >
              Start {effectiveCount > 0 ? `${effectiveCount}-Question ` : ''}
              {mode === 'exam' ? 'Exam' : 'Practice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
