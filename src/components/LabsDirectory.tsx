import { useState } from 'react';
import { Clock, Play, Terminal } from 'lucide-react';
import { ALL_LAB_TASKS } from '../data/questionBank';
import { CERTIFICATIONS } from '../data/syllabus';
import { AttemptRecord, CertId, LabTask } from '../types/exam';

interface LabsDirectoryProps {
  initialFilter: CertId | 'all';
  attempts: AttemptRecord[];
  onStartSingleLab: (lab: LabTask) => void;
  onStartFullCkaExam: () => void;
}

export function LabsDirectory({
  initialFilter,
  attempts,
  onStartSingleLab,
  onStartFullCkaExam,
}: LabsDirectoryProps) {
  const [filter, setFilter] = useState<CertId | 'all'>(initialFilter);

  const visibleLabs =
    filter === 'all'
      ? ALL_LAB_TASKS
      : ALL_LAB_TASKS.filter((l) => l.certId === filter);

  const getBestLabScore = (labId: string): number | null => {
    const scores: number[] = [];
    for (const att of attempts) {
      for (const res of att.labResults ?? []) {
        if (res.taskId === labId) {
          scores.push(res.scorePercent);
        }
      }
    }
    return scores.length > 0 ? Math.max(...scores) : null;
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Simulated Time-Boxed Labs
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Practice real CLI commands, YAML/HCL manifests, and automated rubric grading in a simulated split-pane exam workstation.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartFullCkaExam}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Terminal className="w-4 h-4" aria-hidden="true" />
          Launch Full 16-Task CKA Exam (120m)
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
          {(
            [
              { id: 'all', label: `All Labs (${ALL_LAB_TASKS.length})` },
              {
                id: 'cka',
                label: `CKA Kubernetes (${ALL_LAB_TASKS.filter((l) => l.certId === 'cka').length})`,
              },
              {
                id: 'terraform',
                label: `Terraform HCL (${ALL_LAB_TASKS.filter((l) => l.certId === 'terraform').length})`,
              },
              {
                id: 'aws-saa',
                label: `AWS CLI/IAM (${ALL_LAB_TASKS.filter((l) => l.certId === 'aws-saa').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Labs Table */}
      <div className="mt-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Lab Task</th>
                <th className="py-3 px-4 font-medium">Track & Domain</th>
                <th className="py-3 px-4 font-medium text-right">Time Box</th>
                <th className="py-3 px-4 font-medium text-right">Best Score</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleLabs.map((lab) => {
                const cert = CERTIFICATIONS[lab.certId];
                const domain = cert.domains.find((d) => d.id === lab.domainId);
                const best = getBestLabScore(lab.id);

                return (
                  <tr key={lab.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-slate-900">{lab.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-1 max-w-xl">
                        {lab.scenario}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600 whitespace-nowrap">
                      <div className="font-medium text-slate-800">{cert.shortName}</div>
                      <div className="text-slate-500 mt-0.5">
                        {domain ? `${domain.code}. ${domain.name}` : lab.domainId}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {lab.durationMinutes} min
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {best === null ? (
                        <span className="text-slate-400">Not attempted</span>
                      ) : (
                        <span
                          className={`font-semibold ${
                            best >= 70 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {best}%
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onStartSingleLab(lab)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                        Launch Lab
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
