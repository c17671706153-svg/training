
export enum GoalType {
  FAT_LOSS = '减脂减重',
  STRENGTH = '力量与增肌',
  ENDURANCE = '耐力提升',
  SPECIFIC_PERFORMANCE = '专项运动表现'
}

export enum AssessmentType {
  BASELINE = 'baseline',
  MILESTONE = 'milestone'
}

export interface BodyComposition {
  weight?: number;             // 体重 (kg)
  bmi?: number;                // BMI
  bodyFat?: number;            // 体脂率 (%)
  visceralFat?: number;        // 内脏脂肪等级
  muscleMass?: number;         // 肌肉量 (kg)
  fatMass?: number;            // 脂肪量 (kg)
  bmr?: number;                // 基础代谢率 (kcal)
  water?: number;              // 体水分 (%)
  bodyAge?: number;            // 体年龄 (岁)
  skeletalMuscleRate?: number; // 骨骼肌率 (%)
  protein?: number;            // 蛋白质 (%)
  boneMass?: number;           // 骨量 (kg)
}

export interface UserProfile {
  name: string;
  age: number;
  gender: string;
  experienceLevel: '入门' | '中级' | '高级';
  constraints: string[];
  trainingConditions: string; // P-PROFILE_EDIT: 训练条件
  injuryHistory: string;      // P-PROFILE_EDIT: 伤病史
  bodyComposition?: BodyComposition; // 新增：身体成分指标
}

export interface Goal {
  id: string;
  type: GoalType;
  globalStatement: string;
  targetValue: number;
  unit: string;
  startDate: string;
}

export interface AssessmentResult {
  metric: string;
  value: number;
  unit: string;
}

export interface Assessment {
  id: string;
  type: AssessmentType;
  date: string;
  results: AssessmentResult[];
  riskFlags: string[];
}

export interface Milestone {
  index: number;
  targetDate: string;
  expectedDelta: string;
  focus: string;
}

export interface AbilityMap {
  version: number;
  dimensions: { dimension: string; weight: number }[];
  coreMovementPatterns: string[];
  mef: Record<string, number>; // Minimum Effective Frequency (per week)
  planBPolicy: string;
  continuityRules: string[];
}

export interface TrainingStage {
  index: number;
  name: string;
  focus: string;
  durationWeeks: number; // 默认 2
  expectedDelta: string;
  primaryMetrics: string[];
  driverMetrics: string[];
  dimensionWeights: { dimension: string; weight: number }[];
  coreMovements: string[];
  riskWarnings: string[];
}

export interface LoadMetrics {
  weeklyLoad: number;
  acwr: number; // Acute:Chronic Workload Ratio
  weeklyIncrease: number; // 周增幅 (%)
  status: 'green' | 'yellow' | 'red';
  reason?: string;
}

export interface TwoWeekArchive {
  id: string;
  stageIndex: number;
  weeks: [number, number]; // e.g. [1, 2]
  completionRate: number;
  mefAchievement: Record<string, number>; // pattern -> achieved count
  loadTrend: string;
  variations: string[]; // 偏离原因
  summary: string;
  nextSteps: string;
  decision: 'PROCEED' | 'REPEAT' | 'ADJUST';
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rpe: number;
  pattern: string;
  rest: string;           // 休息时间
  executionPoints: string; // 执行要点
  purpose: string;         // 目的/原因
  // 记录字段
  actualSets?: number;
  actualReps?: string;
  actualWeight?: string;
  isCompleted?: boolean;
}

export interface TrainingSession {
  id: string;
  date: string;
  title: string;
  exercises: Exercise[];
  status: 'pending' | 'completed';
  notes?: string;
  completionRate?: number;
  gcsContribution?: string;
  microAdjustment?: string;
}

export interface PlanPatch {
  id: string;
  targetDayIndex: number;
  patchType: 'DE-LOAD' | 'RE-LOAD' | 'SWAP' | 'SKIP';
  reason: string;
  adjustments: string[];
  appliedAt: string;
}

export interface TrainingPlan {
  id: string;
  goalId: string;
  stages: TrainingStage[];
  currentStageIndex: number;
  abilityMap: AbilityMap;
  archives: TwoWeekArchive[];
}

export interface WeekPlanOutline {
  meta: {
    planId: string;
    generatedAt: string;
    cycleType: "1-week";
    totalDays: 7;
  };
  diagnosis: {
    trainingLevel: 'beginner' | 'intermediate' | 'advanced';
    riskFlags: string[];
    keyLimitations: string[];
  };
  weekGoal: {
    abilityWeights: { dimension: string; weight: number }[];
    kpi: string;
    successCriteria: string;
    focus: string;
  };
  milestones: Milestone[];
  weeklyStructure: {
    distributionLogic: string;
  };
  days: {
    dayIndex: number;
    dayType: string;
    sessionGoal: string;
    estimatedMin: number;
    movementPatterns: string[];
    keyMovements: string[];
    targetRPE: string;
    notes: string;
  }[];
  monitoring: {
    adjustmentRules: string[];
  };
  weekReviewTemplate: string;
}

export interface TrainingDayDetail {
  planId: string;
  dayIndex: number;
  dayType: string;
  sessionDurationMin: number;
  sessionGoal: string;
  blocks: {
    blockName: string;
    blockGoal: string;
    estimatedMin: number;
    items: {
      seq: number;
      name: string;
      sets: number;
      repsOrTime: string;
      rest: string;
      intensity: {
        type: string;
        value: string;
      };
      executionCues: string[];
      purposeReason: string;
      planB: {
        swapTo: string[];
        condition: string;
      };
    }[];
  }[];
  sessionNotes: {
    doNotExceed: string;
    painRule: string;
  };
}

export type ViewState =
  | 'ONBOARD'
  | 'USER_PROFILE'
  | 'GOAL_SETTING'
  | 'HUB'
  | 'TODAY_WORKOUT'
  | 'LOG_SESSION'
  | 'LOG_SUMMARY'
  | 'ASMT_HUB'
  | 'GOAL_DECOMP'
  | 'ABILITY_MAP'
  | 'PLAN_OVERVIEW'
  | 'LOG_HISTORY'
  | 'MILESTONE_REVIEW'
  | 'CYCLE_ARCHIVE'
  | 'LOAD_RISK'
  | 'DISCOVERY'
  | 'PROFILE'
  | 'HELP_GUIDE'
  | 'DAILY_QUIZ'
  | 'CUSTOM_SESSION';
