/** 摇杆输出结果 */
export interface JoystickOutput {
  /** 映射后的方向 */
  direction: 'forward' | 'backward' | 'left' | 'right' | 'stop'
  /** 速度 0-100 */
  speed: number
  /** 原始角度（度），0 = 向上 */
  angle: number
  /** 归一化距离 0-1 */
  distance: number
}

/** 摇杆配置 */
export interface JoystickConfig {
  /** 摇杆底座半径（px） */
  baseRadius: number
  /** 摇杆手柄最大移动半径（px） */
  stickRadius: number
  /** 中心死区百分比（0-1） */
  deadzone: number
  /** 指令发送节流间隔（ms） */
  throttleInterval: number
}

/** 摇杆尺寸预设 */
export type JoystickSize = 'sm' | 'md' | 'lg'

/** 摇杆尺寸映射 */
export const JOYSTICK_SIZE_MAP: Record<JoystickSize, {
  baseSize: number
  stickSize: number
  stickRadius: number
}> = {
  sm: { baseSize: 140, stickSize: 52, stickRadius: 44 },
  md: { baseSize: 176, stickSize: 64, stickRadius: 56 },
  lg: { baseSize: 220, stickSize: 80, stickRadius: 72 },
}

/** 默认摇杆配置 */
export const DEFAULT_JOYSTICK_CONFIG: JoystickConfig = {
  baseRadius: 88,
  stickRadius: 56,
  deadzone: 0.1,
  throttleInterval: 100,
}
