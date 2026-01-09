
import { GoalType } from './types';

export const BATTERY_CONFIG: Record<GoalType, { label: string; unit: string }[]> = {
  [GoalType.FAT_LOSS]: [
    { label: '体重', unit: 'kg' },
    { label: '身高', unit: 'cm' },
    { label: '平板支撑时长', unit: '秒' },
    { label: '髋关节灵活性 (0-10)', unit: '分' }
  ],
  [GoalType.STRENGTH]: [
    { label: '深蹲 1RM (估算)', unit: 'kg' },
    { label: '卧推 1RM (估算)', unit: 'kg' },
    { label: '硬拉 1RM (估算)', unit: 'kg' },
    { label: '体重', unit: 'kg' }
  ],
  [GoalType.ENDURANCE]: [
    // 用户要求删除：5公里用时、静息心率、最大摄氧量
  ],
  [GoalType.SPECIFIC_PERFORMANCE]: [
    { label: '纵跳高度', unit: 'cm' },
    { label: '5-10-5 灵敏度测试', unit: '秒' },
    { label: '10m/20m冲刺', unit: '秒' }
  ]
};
