import { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Play, SlidersHorizontal, Terminal } from 'lucide-react';
import { CERT_LIST } from '../data/syllabus';
import { getLabsByCert, getQuestionsByCert } from '../data/questionBank';
import { AttemptRecord, CertId } from '../types/exam';
import { computeCertAnalytics } from '../utils/examEngine';

interface ExamsDashboardProps {
  attempts: AttemptRecord[];
  onStartOfficialExam: (certId: CertId) => void;
  onOpenCustomConfig: (certId: CertId) => void;
  onOpenLabsForCert: (certId: CertId) => void;
}

export function ExamsDashboard({
  attempts,
  onStartOfficialExam,
  onOpenCustomConfig,
  onOpenLabsForCert,
}: ExamsDashboardProps) {
  const [expandedSyllabus, setExpandedSyllabus] = useState<CertId | null>(null);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            2026 Certification Mock Exams
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Official syllabus exam patterns, time-boxed testing consoles, hands-on terminal labs, and complete answer sheets with explanations.
          </p>
        </div>
        <div className="text-xs sm:text-sm text-slate-600 tabular-nums shrink-0">
          <span>125 Exam Questions</span>
          <span className="mx-2 text-slate-300">·</span>
          <span>24 Hands-On Labs</span>
          <span className="mx-2 text-slate-300">·</span>
          <span>{attempts.length} Completed</span>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {CERT_LIST.map((cert) => {
          const mcqCount = getQuestionsByCert(cert.id).length;
          const labCount = getLabsByCert(cert.id).length;
          const stats = computeCertAnalytics(cert.id, attempts);
          const isCka = cert.id === 'cka';
          const isExpanded = expandedSyllabus === cert.id;

          return (
            <section
              key={cert.id}
              aria-labelledby={`cert-heading-${cert.id}`}
              className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-slate-500">
                    <span>{cert.provider}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="font-mono">{cert.examCode}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span>{cert.syllabusYear} Syllabus</span>
                  </div>

                  <h2
                    id={`cert-heading-${cert.id}`}
                    className="mt-1 font-display text-xl font-bold text-slate-900"
                  >
                    {cert.fullName}
                  </h2>

                  <p className="mt-2 text-sm text-slate-600">{cert.formatSummary}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700 tabular-nums">
                    <div>
                      <span className="text-slate-500">Official Exam: </span>
                      <span className="font-semibold text-slate-900">
                        {cert.officialQuestionCount} {isCka ? 'tasks' : 'questions'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      <span className="font-semibold text-slate-900">{cert.durationMinutes} min</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Passing: </span>
                      <span className="font-semibold text-slate-900">{cert.passingScoreLabel}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Bank: </span>
                      <span className="font-semibold text-slate-900">
                        {isCka
                          ? `${labCount} terminal tasks`
                          : `${mcqCount} questions · ${labCount} labs`}
                      </span>
                    </div>
                    {stats.totalAttempts > 0 && (
                      <div>
                        <span className="text-slate-500">Best: </span>
                        <span
                          className={`font-semibold ${
                            stats.bestScorePercent >= cert.passingPercent
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {stats.bestScorePercent}% ({stats.totalAttempts} runs)
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartOfficialExam(cert.id)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isCka ? (
                      <Terminal className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Play className="w-4 h-4" aria-hidden="true" />
                    )}
                    {isCka ? 'Start 120m CKA Exam' : `Start ${cert.officialQuestionCount}Q Timed Exam`}
                  </button>

                  {!isCka && (
                    <button
                      type="button"
                      onClick={() => onOpenCustomConfig(cert.id)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      Custom Practice
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenLabsForCert(cert.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Labs ({labCount})
                  </button>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setExpandedSyllabus(isExpanded ? null : cert.id)}
                  aria-expanded={isExpanded}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                  {isExpanded ? 'Hide 2026 Syllabus Domains' : `View 2026 Syllabus Domains (${cert.domains.length})`}
                </button>
                <span className="text-xs text-slate-500">
                  {isCka
                    ? 'PSI Remote Terminal + YAML Editor'
                    : cert.id === 'aws-saa'
                    ? 'Pearson VUE Style · Option Strikethrough'
                    : 'PSI HashiCorp Style · MCQ + Fill-in-Blank'}
                </span>
              </div>

              {isExpanded && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-4 font-medium">Domain</th>
                        <th className="py-2 pr-4 font-medium">2026 Syllabus Scope</th>
                        <th className="py-2 text-right font-medium">Weight</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cert.domains.map((domain) => (
                        <tr key={domain.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-4 font-medium text-slate-900 align-top whitespace-nowrap">
                            {domain.code}. {domain.name}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600 text-xs leading-relaxed">
                            {domain.topics.join(' · ')}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-slate-700 align-top">
                            {domain.weightPct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
