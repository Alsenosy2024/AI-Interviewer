export type Language = 'en' | 'ar';

export enum Screen {
  HOME = 'HOME',
  SETUP = 'SETUP',
  ASSESSMENT = 'ASSESSMENT',
  RESULTS = 'RESULTS'
}

export interface JobRole {
  id: number;
  title_en: string;
  title_ar: string;
  category: string;
}

export interface Question {
  questionText: string;
  options: string[];
  correctAnswer: string; // "A", "B", "C", or "D" for text-based
  type: 'Technical' | 'Behavioral';
}

export interface UserResponse {
  questionIndex: number;
  selectedAnswer: string; // This can be "A. ..." for text or the full transcript for verbal
}

export interface CompetencyScore {
  competency: string;
  score: number; // Score out of 100
}

export interface Report {
  totalScore: number;
  strengths: string;
  weaknesses: string;
  recommendations: string;
  competencyScores: CompetencyScore[];
}

export interface User {
  name: string;
  email: string;
  picture?: string;
}

export interface AssessmentConfig {
  jobTitle: string;
  numQuestions: number;
  assessmentType: 'text' | 'verbal';
  timerInSeconds?: number;
}