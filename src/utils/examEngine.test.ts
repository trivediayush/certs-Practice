import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCertAnalytics,
  computeScaledScore,
  formatDurationClock,
  gradeLabExam,
  gradeMcqExam,
  gradeQuestion,
} from './examEngine';
import {
  createInitialLabState,
  executeLabCommand,
  gradeLabTask,
} from './labSimulator';
import { TERRAFORM_QUESTIONS } from '../data/terraformQuestions';
import { AWS_SAA_QUESTIONS } from '../data/awsQuestions';
import { CKA_EXAM_TASKS } from '../data/ckaLabs';
import { CLOUD_HANDS_ON_LABS } from '../data/cloudLabs';

test('question bank meets full official 2026 exam counts and CKA 100% weight', () => {
  assert.ok(TERRAFORM_QUESTIONS.length >= 57, 'Terraform needs >= 57 official exam questions');
  assert.equal(AWS_SAA_QUESTIONS.length, 65, 'AWS SAA-C03 needs exact 65 official exam questions');
  assert.equal(CKA_EXAM_TASKS.length, 16, 'CKA needs 16 official performance-based tasks');
  assert.ok(CLOUD_HANDS_ON_LABS.length >= 8, 'Cloud hands-on labs should include Terraform & AWS labs');

  const ckaTotalWeight = CKA_EXAM_TASKS.reduce((sum, t) => sum + t.weightPct, 0);
  assert.equal(ckaTotalWeight, 100, 'CKA task weights must sum to 100%');
});

test('grades single-choice, multi-select, true/false, and fill-in-the-blank accurately', () => {
  const fillQ = TERRAFORM_QUESTIONS.find((q) => q.type === 'fill_blank')!;
  const multiQ = TERRAFORM_QUESTIONS.find((q) => q.type === 'multiple')!;

  // Case-insensitive whitespace-normalized fill-in-the-blank
  const fillCorrect = gradeQuestion(
    fillQ,
    { textAnswer: `  ${fillQ.acceptedAnswers![0].toUpperCase()}  ` },
    false
  );
  assert.equal(fillCorrect.isCorrect, true);

  const fillWrong = gradeQuestion(fillQ, { textAnswer: 'wrong command' }, true);
  assert.equal(fillWrong.isCorrect, false);
  assert.equal(fillWrong.flagged, true);

  // Multi-select requires exact match (order-independent)
  const multiCorrect = gradeQuestion(
    multiQ,
    { selectedOptionIds: [...multiQ.correctOptionIds!].reverse() },
    false
  );
  assert.equal(multiCorrect.isCorrect, true);

  const multiPartial = gradeQuestion(
    multiQ,
    { selectedOptionIds: [multiQ.correctOptionIds![0]] },
    false
  );
  assert.equal(multiPartial.isCorrect, false);
});

test('computes AWS SAA-C03 100-1000 scaled score and pass/fail threshold (720)', () => {
  assert.equal(computeScaledScore('aws-saa', 0), 100);
  assert.equal(computeScaledScore('aws-saa', 100), 1000);
  assert.equal(computeScaledScore('aws-saa', 72), 748);
  assert.equal(computeScaledScore('terraform', 80), undefined);

  const subset = AWS_SAA_QUESTIONS.slice(0, 10);
  const allRight: Record<string, { selectedOptionIds: string[] }> = {};
  for (const q of subset) {
    allRight[q.id] = { selectedOptionIds: q.correctOptionIds! };
  }
  const attempt = gradeMcqExam({
    certId: 'aws-saa',
    mode: 'exam',
    title: 'AWS SAA-C03 Test',
    questions: subset,
    answers: allRight,
    flaggedIds: new Set(),
    durationSeconds: 300,
    timeLimitSeconds: 7800,
  });

  assert.equal(attempt.scorePercent, 100);
  assert.equal(attempt.scaledScore, 1000);
  assert.equal(attempt.passed, true);
  assert.ok(attempt.domainBreakdown.length > 0);
});

test('CKA interactive terminal simulator mutates state and grades rubric accurately', () => {
  const task1 = CKA_EXAM_TASKS[0]; // Fix Worker Node NotReady
  let state = createInitialLabState(task1);

  state = executeLabCommand(state, 'kubectl config use-context k8s-prod-1', task1);
  assert.equal(state.currentContext, 'k8s-prod-1');

  state = executeLabCommand(state, 'kubectl get nodes', task1);
  assert.ok(state.terminalLog[state.terminalLog.length - 1].output.includes('NotReady'));

  state = executeLabCommand(state, 'sudo systemctl restart kubelet', task1);
  state = executeLabCommand(state, 'kubectl get nodes', task1);
  const finalNodesOut = state.terminalLog[state.terminalLog.length - 1].output;
  assert.ok(!finalNodesOut.includes('NotReady'));
  assert.ok(!finalNodesOut.includes('KubeletStopped'));

  const graded = gradeLabTask(task1, state, false);
  assert.equal(graded.passed, true);
  assert.equal(graded.scorePercent, 100);

  const labAttempt = gradeLabExam({
    certId: 'cka',
    kind: 'single-lab',
    mode: 'practice',
    title: task1.title,
    tasks: [task1],
    taskResults: [graded],
    durationSeconds: 120,
    timeLimitSeconds: 480,
  });
  assert.equal(labAttempt.passed, true);
  assert.equal(labAttempt.scorePercent, 100);
});

test('analytics aggregates attempts and formats clock cleanly', () => {
  const subset = TERRAFORM_QUESTIONS.slice(0, 4);
  const answers: Record<string, { selectedOptionIds?: string[]; textAnswer?: string }> = {};
  for (const q of subset) {
    answers[q.id] = q.type === 'fill_blank'
      ? { textAnswer: q.acceptedAnswers![0] }
      : { selectedOptionIds: q.correctOptionIds! };
  }
  const att = gradeMcqExam({
    certId: 'terraform',
    mode: 'practice',
    title: 'TF Drill',
    questions: subset,
    answers,
    flaggedIds: new Set(),
    durationSeconds: 80,
    timeLimitSeconds: 600,
  });
  const analytics = computeCertAnalytics('terraform', [att]);
  assert.equal(analytics.totalAttempts, 1);
  assert.equal(analytics.passedAttempts, 1);
  assert.equal(analytics.bestScorePercent, 100);
  assert.equal(analytics.avgSecondsPerItem, 20);

  assert.equal(formatDurationClock(3661), '01:01:01');
  assert.equal(formatDurationClock(125), '02:05');
});
