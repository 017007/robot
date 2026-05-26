/**
 * 机器人工作状态枚举
 * 全部由云端发送状态切换指令，客户端维护本地逻辑
 */
export type RobotOpState =
  | 0  // 空闲
  | 1  // 自动巡逻
  | 4  // 手动控制
  | 5  // 退出手动模式（过渡）
  | 6  // 返航回起点
  | 7  // 充电状态
  | 8  // 报警状态

/** 状态名称映射 */
export const STATE_LABELS: Record<RobotOpState, string> = {
  0: '空闲',
  1: '自动巡逻',
  4: '手动控制',
  5: '退出手动模式',
  6: '返航回起点',
  7: '充电中',
  8: '报警',
}

/** 状态颜色映射 */
export const STATE_COLORS: Record<RobotOpState, string> = {
  0: 'text-muted-foreground',
  1: 'text-primary',
  4: 'text-warning',
  5: 'text-warning',
  6: 'text-amber-500',
  7: 'text-success',
  8: 'text-destructive',
}

/** 状态背景色映射 */
export const STATE_BG_COLORS: Record<RobotOpState, string> = {
  0: 'bg-muted/30',
  1: 'bg-primary/10',
  4: 'bg-warning/10',
  5: 'bg-warning/10',
  6: 'bg-amber-500/10',
  7: 'bg-success/10',
  8: 'bg-destructive/10',
}

/** 进入手动模式前的巡逻动作（用于恢复逻辑） */
export type PrevPatrolAction = 'pause' | 'cancel' | null

/** 机器人设置 */
export interface RobotSettings {
  /** 自动巡逻间隔（分钟），0 表示不自动巡逻 */
  patrolInterval: number
  /** 每日定时充电时间（HH:mm 格式） */
  chargingTime: string
  /** 低电量阈值（百分比），低于此值时自动触发充电 */
  batteryThreshold: number
  /** 手动控制超时（秒），无操作后自动退出手动模式 */
  manualTimeout: number
}

/** 默认设置 */
export const DEFAULT_ROBOT_SETTINGS: RobotSettings = {
  patrolInterval: 0,
  chargingTime: '23:00',
  batteryThreshold: 20,
  manualTimeout: 120,
}

/** 状态指令类型 */
export interface StateCommand {
  cmdType: 'state'
  targetState: RobotOpState
  /** pause=暂停巡逻, cancel=取消巡逻, exit=退出 */
  action?: 'pause' | 'cancel' | 'exit'
}

/** 设置指令类型 */
export interface SettingsCommand {
  cmdType: 'settings'
  settings: Partial<RobotSettings>
}
