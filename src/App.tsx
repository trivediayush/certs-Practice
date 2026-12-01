import { useState } from 'react';
import { CERTIFICATIONS } from './data/syllabus';
import { CKA_EXAM_TASKS } from './data/ckaLabs';
import { getQuestionById, getQuestionsByCert } from './data/questionBank';
import {
  AttemptRecord,
  CertId,
  ExamMode,
  ExamQuestion,
  LabTask,
} from './types/exam';
import { selectExamQuestions } from './utils/examEngine';
import {
  addAttemptRecord,
  clearAttemptHistory,
  deleteAttemptRecord,
  loadAttemptHistory,
} from './utils/storage';
import { AppTab, TopBar } from './components/TopBar';
import { ExamsDashboard } from './components/ExamsDashboard';
import { CustomExamConfig, ExamConfigModal } from './components/ExamConfigModal';
import { McqExamConsole } from './components/McqExamConsole';
import { LabSimulatorConsole } from './components/LabSimulatorConsole';
import { AnswerSheetView } from './components/AnswerSheetView';
import { LabsDirectory } from './components/LabsDirectory';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { HistoryView } from './components/HistoryView';

type ActiveSession =
  | {
      kind: 'mcq';
      certId: CertId;
      mode: ExamMode;
      title: string;
      questions: ExamQuestion[];
      durationMinutes: number;
      instantFeedback: boolean;
    }
  | {
      kind: 'lab-exam' | 'single-lab';
      certId: CertId;
      mode: ExamMode;
      title: string;
      tasks: LabTask[];
      durationMinutes: number;
    };

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('exams');
  const [labsFilter, setLabsFilter] = useState<CertId | 'all'>('all');
  const [attempts, setAttempts] = useState<AttemptRecord[]>(() => loadAttemptHistory());
  const [configModalCert, setConfigModalCert] = useState<CertId | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [viewingAttempt, setViewingAttempt] = useState<AttemptRecord | null>(null);

  const launchOfficialExam = (certId: CertId) => {
    const cert = CERTIFICATIONS[certId];
    setViewingAttempt(null);

    if (certId === 'cka') {
      setActiveSession({
        kind: 'lab-exam',
        certId: 'cka',
        mode: 'exam',
        title: `${cert.shortName} Official 16-Task Mock Exam`,
        tasks: CKA_EXAM_TASKS,
        durationMinutes: cert.durationMinutes,
      });
      return;
    }

    const questions = selectExamQuestions({
      allQuestions: getQuestionsByCert(certId),
      count: cert.officialQuestionCount,
      shuffle: true,
    });

    setActiveSession({
      kind: 'mcq',
      certId,
      mode: 'exam',
      title: `${cert.shortName} Official Timed Mock (${questions.length}Q)`,
      questions,
      durationMinutes: cert.durationMinutes,
      instantFeedback: false,
    });
  };

  const launchCustomExam = (cfg: CustomExamConfig) => {
    const cert = CERTIFICATIONS[cfg.certId];
    const questions = selectExamQuestions({
      allQuestions: getQuestionsByCert(cfg.certId),
      count: cfg.questionCount,
      domainIds: cfg.domainIds,
      shuffle: cfg.shuffle,
    });
    if (questions.length === 0) return;

    setConfigModalCert(null);
    setViewingAttempt(null);
    setActiveSession({
      kind: 'mcq',
      certId: cfg.certId,
      mode: cfg.mode,
      title: `${cert.shortName} ${cfg.mode === 'exam' ? 'Timed Mock' : 'Practice'} (${questions.length}Q)`,
      questions,
      durationMinutes: cfg.durationMinutes,
      instantFeedback: cfg.instantFeedback,
    });
  };

  const launchDomainDrill = (certId: CertId, domainId: string) => {
    const cert = CERTIFICATIONS[certId];
    const domain = cert.domains.find((d) => d.id === domainId);
    const questions = selectExamQuestions({
      allQuestions: getQuestionsByCert(certId),
      count: 25,
      domainIds: [domainId],
      shuffle: true,
    });
    if (questions.length === 0) return;

    setViewingAttempt(null);
    setActiveSession({
      kind: 'mcq',
      certId,
      mode: 'practice',
      title: `${cert.shortName} — ${domain?.name ?? 'Domain'} Drill`,
      questions,
      durationMinutes: Math.max(10, questions.length * 2),
      instantFeedback: true,
    });
  };

  const launchSingleLab = (lab: LabTask) => {
    setViewingAttempt(null);
    setActiveSession({
      kind: 'single-lab',
      certId: lab.certId,
      mode: 'practice',
      title: lab.title,
      tasks: [lab],
      durationMinutes: lab.durationMinutes,
    });
  };

  const handleSessionComplete = (attempt: AttemptRecord) => {
    const updated = addAttemptRecord(attempt);
    setAttempts(updated);
    setActiveSession(null);
    setViewingAttempt(attempt);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleRetakeMissed = (certId: CertId, missedIds: string[]) => {
    const cert = CERTIFICATIONS[certId];
    const missedQuestions = missedIds
      .map((id) => getQuestionById(id))
      .filter((q): q is ExamQuestion => Boolean(q));

    if (missedQuestions.length === 0) return;
    setViewingAttempt(null);
    setActiveSession({
      kind: 'mcq',
      certId,
      mode: 'practice',
      title: `${cert.shortName} — Missed Questions Review (${missedQuestions.length}Q)`,
      questions: missedQuestions,
      durationMinutes: Math.max(10, missedQuestions.length * 2),
      instantFeedback: true,
    });
  };

  // Distraction-free Active Exam / Lab View
  if (activeSession) {
    if (activeSession.kind === 'mcq') {
      return (
        <McqExamConsole
          certId={activeSession.certId}
          mode={activeSession.mode}
          title={activeSession.title}
          questions={activeSession.questions}
          durationMinutes={activeSession.durationMinutes}
          instantFeedback={activeSession.instantFeedback}
          onComplete={handleSessionComplete}
          onAbort={() => setActiveSession(null)}
        />
      );
    }

    return (
      <LabSimulatorConsole
        certId={activeSession.certId}
        kind={activeSession.kind}
        mode={activeSession.mode}
        title={activeSession.title}
        tasks={activeSession.tasks}
        durationMinutes={activeSession.durationMinutes}
        onComplete={handleSessionComplete}
        onAbort={() => setActiveSession(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setViewingAttempt(null);
          setActiveTab(tab);
        }}
        onQuickExam={() => {
          setViewingAttempt(null);
          setConfigModalCert('terraform');
        }}
      />

      <div className="flex-1">
        {viewingAttempt ? (
          <AnswerSheetView
            attempt={viewingAttempt}
            onBack={() => setViewingAttempt(null)}
            onRetakeMissed={(missedIds) =>
              handleRetakeMissed(viewingAttempt.certId, missedIds)
            }
            onRetakeFull={() => launchOfficialExam(viewingAttempt.certId)}
          />
        ) : activeTab === 'exams' ? (
          <ExamsDashboard
            attempts={attempts}
            onStartOfficialExam={launchOfficialExam}
            onOpenCustomConfig={(certId) => setConfigModalCert(certId)}
            onOpenLabsForCert={(certId) => {
              setLabsFilter(certId);
              setActiveTab('labs');
            }}
          />
        ) : activeTab === 'labs' ? (
          <LabsDirectory
            initialFilter={labsFilter}
            attempts={attempts}
            onStartSingleLab={launchSingleLab}
            onStartFullCkaExam={() => launchOfficialExam('cka')}
          />
        ) : activeTab === 'analytics' ? (
          <AnalyticsDashboard
            attempts={attempts}
            onDrillDomain={launchDomainDrill}
            onStartOfficialExam={launchOfficialExam}
            onOpenAttempt={(att) => setViewingAttempt(att)}
          />
        ) : (
          <HistoryView
            attempts={attempts}
            onOpenAnswerSheet={(att) => setViewingAttempt(att)}
            onDeleteAttempt={(id) => setAttempts(deleteAttemptRecord(id))}
            onClearAll={() => setAttempts(clearAttemptHistory())}
            onGoToExams={() => setActiveTab('exams')}
          />
        )}
      </div>

      {configModalCert && (
        <ExamConfigModal
          certId={configModalCert}
          onClose={() => setConfigModalCert(null)}
          onLaunch={launchCustomExam}
        />
      )}
    </div>
  );
}
