import { CertId, ExamQuestion, LabTask } from '../types/exam';
import { TERRAFORM_QUESTIONS } from './terraformQuestions';
import { AWS_SAA_QUESTIONS } from './awsQuestions';
import { CKA_EXAM_TASKS } from './ckaLabs';
import { CLOUD_HANDS_ON_LABS } from './cloudLabs';

export const ALL_MCQ_QUESTIONS: ExamQuestion[] = [
  ...TERRAFORM_QUESTIONS,
  ...AWS_SAA_QUESTIONS,
];

export const ALL_LAB_TASKS: LabTask[] = [
  ...CKA_EXAM_TASKS,
  ...CLOUD_HANDS_ON_LABS,
];

export function getQuestionsByCert(certId: CertId): ExamQuestion[] {
  return ALL_MCQ_QUESTIONS.filter((q) => q.certId === certId);
}

export function getLabsByCert(certId: CertId): LabTask[] {
  return ALL_LAB_TASKS.filter((l) => l.certId === certId);
}

export function getQuestionById(id: string): ExamQuestion | undefined {
  return ALL_MCQ_QUESTIONS.find((q) => q.id === id);
}

export function getLabById(id: string): LabTask | undefined {
  return ALL_LAB_TASKS.find((l) => l.id === id);
}
