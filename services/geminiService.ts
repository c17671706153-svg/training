import { Goal, Assessment, UserProfile, TrainingSession, WeekPlanOutline, TrainingDayDetail } from "../types";

// 后端 API 基础 URL
// @ts-ignore
const API_BASE_URL = (import.meta as any).env.VITE_API_URL || (import.meta as any).env.PROD ? '' : 'http://localhost:3001';

export const generateTrainingPlan = async (
  mode: 'WEEK_OUTLINE' | 'DAY_DETAIL' | 'GOAL_DECOMP',
  inputs: any,
  dayIndex?: number,
  weekOutline?: WeekPlanOutline,
  currentState?: any
): Promise<any> => {
  const response = await fetch(`${API_BASE_URL}/api/generate-training-plan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode, dayIndex, inputs, weekOutline, currentState }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || '生成训练计划失败');
  }

  return response.json();
};

export const getWorkoutSummaryAdvice = async (
  session: TrainingSession,
  goal: Goal
): Promise<{ summary: string; adjustment: string; gcs: string }> => {
  const response = await fetch(`${API_BASE_URL}/api/workout-summary`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ session, goal }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || '获取训练总结失败');
  }

  return response.json();
};

export const getWhyExplanation = async (
  exerciseName: string,
  baseline: Assessment,
  goal: Goal
): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/api/explain-exercise`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ exerciseName, baseline, goal }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || '获取动作解释失败');
  }

  const data = await response.json();
  return data.explanation || "暂无解释。";
};

export interface QuizData {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export const generateDailyQuiz = async (
  session: TrainingSession
): Promise<QuizData[]> => {
  const response = await fetch(`${API_BASE_URL}/api/generate-quiz`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ session }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || '生成小测失败');
  }

  return response.json();
};

export interface AssessmentAnalysis {
  status: string;
  riskAssessment: string;
  scientificAdvice: string;
  goalRationality: string;
}

export const getAssessmentAnalysis = async (
  user: UserProfile,
  baseline: Assessment,
  goal: Goal
): Promise<AssessmentAnalysis> => {
  const response = await fetch(`${API_BASE_URL}/api/assessment-analysis`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ user, baseline, goal }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || '获取评估分析失败');
  }

  return response.json();
};
