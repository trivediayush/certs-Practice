import {
  AttemptRecord,
  CertAnalyticsSummary,
  CertId,
  DomainScoreBreakdown,
  ExamMode,
  ExamQuestion,
  GradedLabTaskResult,
  GradedQuestionResult,
  LabTask,
  UserAnswerMap,
} from '../types/exam';
import { CERTIFICATIONS } from '../data/syllabus';

export function normalizeTextAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function isQuestionAnswered(
  question: ExamQuestion,
  answer?: UserAnswerMap[string]
): boolean {
  if (!answer) return false;
  if (question.type === 'fill_blank') {
    return (answer.textAnswer ?? '').trim().length > 0;
  }
  return (answer.selectedOptionIds ?? []).length > 0;
}

export function gradeQuestion(
  question: ExamQuestion,
  answer: UserAnswerMap[string] | undefined,
  flagged: boolean
): GradedQuestionResult {
  const userSelected = [...(answer?.selectedOptionIds ?? [])].sort();
  const userText = (answer?.textAnswer ?? '').trim();
  const correctIds = [...(question.correctOptionIds ?? [])].sort();
  const accepted = question.acceptedAnswers ?? [];

  const unanswered = !isQuestionAnswered(question, answer);
  let isCorrect = false;

  if (!unanswered) {
    if (question.type === 'fill_blank') {
      const normalized = normalizeTextAnswer(userText);
      isCorrect = accepted.some((acc) => normalizeTextAnswer(acc) === normalized);
    } else {
      isCorrect =
        userSelected.length === correctIds.length &&
        userSelected.every((val, idx) => val === correctIds[idx]);
    }
  }

  return {
    questionId: question.id,
    domainId: question.domainId,
    isCorrect,
    isUnanswered: unanswered,
    userSelectedOptionIds: userSelected,
    userTextAnswer: userText,
    correctOptionIds: correctIds,
    acceptedAnswers: accepted,
    flagged,
  };
}

export function computeScaledScore(certId: CertId, scorePercent: number): number | undefined {
  const cert = CERTIFICATIONS[certId];
  if (!cert.scaledScoreRange) return undefined;
  const { min, max } = cert.scaledScoreRange;
  const clamped = Math.max(0, Math.min(100, scorePercent));
  return Math.round(min + (clamped / 100) * (max - min));
}

export function gradeMcqExam(params: {
  certId: CertId;
  mode: ExamMode;
  title: string;
  questions: ExamQuestion[];
  answers: UserAnswerMap;
  flaggedIds: Set<string>;
  durationSeconds: number;
  timeLimitSeconds: number;
  completedAt?: string;
}): AttemptRecord {
  const cert = CERTIFICATIONS[params.certId];
  const results = params.questions.map((q) =>
    gradeQuestion(q, params.answers[q.id], params.flaggedIds.has(q.id))
  );

  const totalItems = results.length;
  const correctItems = results.filter((r) => r.isCorrect).length;
  const scorePercent = totalItems > 0 ? Math.round((correctItems / totalItems) * 100) : 0;
  const scaledScore = computeScaledScore(params.certId, scorePercent);

  const passed = cert.scaledScoreRange
    ? (scaledScore ?? 0) >= cert.scaledScoreRange.pass
    : scorePercent >= cert.passingPercent;

  const domainBreakdown: DomainScoreBreakdown[] = cert.domains
    .map((domain) => {
      const domainResults = results.filter((r) => r.domainId === domain.id);
      const dTotal = domainResults.length;
      const dCorrect = domainResults.filter((r) => r.isCorrect).length;
      return {
        domainId: domain.id,
        domainCode: domain.code,
        domainName: domain.name,
        correct: dCorrect,
        total: dTotal,
        percentage: dTotal > 0 ? Math.round((dCorrect / dTotal) * 100) : 0,
        weightPct: domain.weightPct,
      };
    })
    .filter((d) => d.total > 0);

  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    certId: params.certId,
    kind: 'mcq',
    mode: params.mode,
    title: params.title,
    completedAt: params.completedAt ?? new Date().toISOString(),
    durationSeconds: Math.max(1, params.durationSeconds),
    timeLimitSeconds: params.timeLimitSeconds,
    totalItems,
    correctItems,
    scorePercent,
    scaledScore,
    passed,
    passingThresholdLabel: cert.passingScoreLabel,
    domainBreakdown,
    questionIds: params.questions.map((q) => q.id),
    questionResults: results,
  };
}

export function gradeLabExam(params: {
  certId: CertId;
  kind: 'lab-exam' | 'single-lab';
  mode: ExamMode;
  title: string;
  tasks: LabTask[];
  taskResults: GradedLabTaskResult[];
  durationSeconds: number;
  timeLimitSeconds: number;
  completedAt?: string;
}): AttemptRecord {
  const cert = CERTIFICATIONS[params.certId];
  const totalWeight = params.tasks.reduce((sum, t) => sum + t.weightPct, 0) || 100;
  const earnedWeight = params.taskResults.reduce((sum, res) => {
    return sum + (res.weightPct * res.scorePercent) / 100;
  }, 0);

  const scorePercent = Math.round((earnedWeight / totalWeight) * 100);
  const passingPercent = params.kind === 'single-lab' ? 70 : cert.passingPercent;
  const passed = scorePercent >= passingPercent;
  const correctItems = params.taskResults.filter((r) => r.passed).length;

  const domainBreakdown: DomainScoreBreakdown[] = cert.domains
    .map((domain) => {
      const domainTasks = params.taskResults.filter((r) => r.domainId === domain.id);
      const dTotal = domainTasks.length;
      const dPassed = domainTasks.filter((r) => r.passed).length;
      const dAvgPct =
        dTotal > 0
          ? Math.round(domainTasks.reduce((s, t) => s + t.scorePercent, 0) / dTotal)
          : 0;
      return {
        domainId: domain.id,
        domainCode: domain.code,
        domainName: domain.name,
        correct: dPassed,
        total: dTotal,
        percentage: dAvgPct,
        weightPct: domain.weightPct,
      };
    })
    .filter((d) => d.total > 0);

  return {
    id: `lab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    certId: params.certId,
    kind: params.kind,
    mode: params.mode,
    title: params.title,
    completedAt: params.completedAt ?? new Date().toISOString(),
    durationSeconds: Math.max(1, params.durationSeconds),
    timeLimitSeconds: params.timeLimitSeconds,
    totalItems: params.tasks.length,
    correctItems,
    scorePercent,
    passed,
    passingThresholdLabel: params.kind === 'single-lab' ? '70%' : cert.passingScoreLabel,
    domainBreakdown,
    labResults: params.taskResults,
  };
}

export function selectExamQuestions(params: {
  allQuestions: ExamQuestion[];
  count: number;
  domainIds?: string[];
  shuffle?: boolean;
}): ExamQuestion[] {
  const pool =
    params.domainIds && params.domainIds.length > 0
      ? params.allQuestions.filter((q) => params.domainIds!.includes(q.domainId))
      : [...params.allQuestions];

  const ordered = params.shuffle ? shuffleArray(pool) : pool;
  return ordered.slice(0, Math.min(params.count, ordered.length)).map((q) => {
    if (
      params.shuffle !== false &&
      q.options &&
      q.options.length > 2 &&
      (q.type === 'single' || q.type === 'multiple')
    ) {
      return {
        ...q,
        options: shuffleArray(q.options),
      };
    }
    return q;
  });
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function computeCertAnalytics(
  certId: CertId,
  attempts: AttemptRecord[]
): CertAnalyticsSummary {
  const cert = CERTIFICATIONS[certId];
  const certAttempts = attempts
    .filter((a) => a.certId === certId)
    .sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

  const totalAttempts = certAttempts.length;
  const passedAttempts = certAttempts.filter((a) => a.passed).length;
  const bestScorePercent =
    totalAttempts > 0 ? Math.max(...certAttempts.map((a) => a.scorePercent)) : 0;
  const latestScorePercent =
    totalAttempts > 0 ? certAttempts[certAttempts.length - 1].scorePercent : null;
  const averageScorePercent =
    totalAttempts > 0
      ? Math.round(certAttempts.reduce((s, a) => s + a.scorePercent, 0) / totalAttempts)
      : 0;

  const totalItemsAcross = certAttempts.reduce((s, a) => s + a.totalItems, 0);
  const totalSecAcross = certAttempts.reduce((s, a) => s + a.durationSeconds, 0);
  const avgSecondsPerItem =
    totalItemsAcross > 0 ? Math.round(totalSecAcross / totalItemsAcross) : 0;

  const domainTotals = new Map<string, { correct: number; total: number }>();
  for (const att of certAttempts) {
    for (const d of att.domainBreakdown) {
      const prev = domainTotals.get(d.domainId) ?? { correct: 0, total: 0 };
      domainTotals.set(d.domainId, {
        correct: prev.correct + d.correct,
        total: prev.total + d.total,
      });
    }
  }

  const domainMastery = cert.domains.map((domain) => {
    const stat = domainTotals.get(domain.id);
    const total = stat?.total ?? 0;
    const correct = stat?.correct ?? 0;
    return {
      domainId: domain.id,
      domainCode: domain.code,
      domainName: domain.name,
      weightPct: domain.weightPct,
      correct,
      total,
      accuracyPct: total > 0 ? Math.round((correct / total) * 100) : null,
    };
  });

  const recentScores = certAttempts.slice(-10).map((a, idx) => ({
    attemptId: a.id,
    label: `#${Math.max(1, certAttempts.length - Math.min(10, certAttempts.length) + idx + 1)}`,
    scorePercent: a.scorePercent,
    passed: a.passed,
    completedAt: a.completedAt,
  }));

  return {
    certId,
    totalAttempts,
    passedAttempts,
    bestScorePercent,
    latestScorePercent,
    averageScorePercent,
    avgSecondsPerItem,
    domainMastery,
    recentScores,
  };
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}
