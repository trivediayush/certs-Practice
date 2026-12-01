export type CertId = 'terraform' | 'aws-saa' | 'cka';

export type QuestionType = 'single' | 'multiple' | 'true_false' | 'fill_blank';

export type ExamMode = 'exam' | 'practice';

export interface SyllabusDomain {
  id: string;
  code: string;
  name: string;
  weightPct: number;
  topics: string[];
}

export interface CertificationBlueprint {
  id: CertId;
  shortName: string;
  fullName: string;
  examCode: string;
  provider: string;
  syllabusYear: string;
  examStyle: 'psi-hashicorp' | 'pearson-vue-aws' | 'psi-linux-foundation';
  officialQuestionCount: number;
  durationMinutes: number;
  passingScoreLabel: string;
  passingPercent: number;
  scaledScoreRange?: { min: number; max: number; pass: number };
  formatSummary: string;
  domains: SyllabusDomain[];
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface ExamQuestion {
  id: string;
  certId: CertId;
  domainId: string;
  objectiveCode: string;
  type: QuestionType;
  difficulty: 'associate' | 'intermediate' | 'hard';
  prompt: string;
  codeSnippet?: string;
  options?: QuestionOption[];
  selectCount?: number;
  correctOptionIds?: string[];
  acceptedAnswers?: string[];
  placeholder?: string;
  explanation: string;
  wrongOptionNotes?: string;
  docReference: string;
}

export interface LabCheck {
  id: string;
  description: string;
  type: 'command_regex' | 'file_contains' | 'state_equals' | 'context_used';
  target?: string;
  pattern?: string;
  expectedValue?: string;
  points: number;
}

export interface VirtualClusterResource {
  kind: string;
  name: string;
  namespace: string;
  status: string;
  spec: Record<string, string | number | boolean | string[]>;
}

export interface LabTask {
  id: string;
  certId: CertId;
  domainId: string;
  title: string;
  weightPct: number;
  durationMinutes: number;
  difficulty: 'standard' | 'hard';
  contextName: string;
  namespace: string;
  scenario: string;
  requirements: string[];
  initialFiles: Record<string, string>;
  initialResources: VirtualClusterResource[];
  docsHintTitle: string;
  docsHintSnippet: string;
  checks: LabCheck[];
  solutionCommands: string[];
  solutionManifest?: { filename: string; content: string };
  explanation: string;
  docReference: string;
}

export interface UserAnswerMap {
  [questionId: string]: {
    selectedOptionIds?: string[];
    textAnswer?: string;
  };
}

export interface GradedQuestionResult {
  questionId: string;
  domainId: string;
  isCorrect: boolean;
  isUnanswered: boolean;
  userSelectedOptionIds: string[];
  userTextAnswer: string;
  correctOptionIds: string[];
  acceptedAnswers: string[];
  flagged: boolean;
}

export interface LabCheckResult {
  checkId: string;
  description: string;
  passed: boolean;
  points: number;
  earnedPoints: number;
}

export interface GradedLabTaskResult {
  taskId: string;
  domainId: string;
  title: string;
  weightPct: number;
  passed: boolean;
  scorePercent: number;
  checkResults: LabCheckResult[];
  commandsExecuted: string[];
  finalFiles: Record<string, string>;
  flagged: boolean;
}

export interface DomainScoreBreakdown {
  domainId: string;
  domainCode: string;
  domainName: string;
  correct: number;
  total: number;
  percentage: number;
  weightPct: number;
}

export interface AttemptRecord {
  id: string;
  certId: CertId;
  kind: 'mcq' | 'lab-exam' | 'single-lab';
  mode: ExamMode;
  title: string;
  completedAt: string;
  durationSeconds: number;
  timeLimitSeconds: number;
  totalItems: number;
  correctItems: number;
  scorePercent: number;
  scaledScore?: number;
  passed: boolean;
  passingThresholdLabel: string;
  domainBreakdown: DomainScoreBreakdown[];
  questionIds?: string[];
  questionResults?: GradedQuestionResult[];
  labResults?: GradedLabTaskResult[];
}

export interface CertAnalyticsSummary {
  certId: CertId;
  totalAttempts: number;
  passedAttempts: number;
  bestScorePercent: number;
  latestScorePercent: number | null;
  averageScorePercent: number;
  avgSecondsPerItem: number;
  domainMastery: Array<{
    domainId: string;
    domainCode: string;
    domainName: string;
    weightPct: number;
    correct: number;
    total: number;
    accuracyPct: number | null;
  }>;
  recentScores: Array<{
    attemptId: string;
    label: string;
    scorePercent: number;
    passed: boolean;
    completedAt: string;
  }>;
}
