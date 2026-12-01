import { ExamQuestion } from '../types/exam';
import { AWS_QUESTIONS_PART_1 } from './awsQuestionsPart1';
import { AWS_QUESTIONS_PART_2 } from './awsQuestionsPart2';

export const AWS_SAA_QUESTIONS: ExamQuestion[] = [
  ...AWS_QUESTIONS_PART_1,
  ...AWS_QUESTIONS_PART_2,
];
