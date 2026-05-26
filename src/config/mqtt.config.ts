/**
 * ============================================================
 * MQTT 配置文件 - 接口协议对接配置中心
 * ============================================================
 */

// ============ MQTT Broker 连接配置 ============
export const MQTT_CONFIG = {
  broker: 'wss://ja33af32.ala.cn-hangzhou.emqxsl.cn',
  port: 8084,
  username: 'app_user',
  password: 'rgznydsjxy',
  clientId: 'ros2_robot_002',
  keepalive: 60,
  reconnect: true,
  reconnectPeriod: 3000,
  connectTimeout: 10000,
  useTLS: true,
} as const

// ============ 设备配置 ============
export const DEVICE_CONFIG = {
  deviceId: 'ROBOT_001',
} as const

// ============ MQTT Topic 配置 ============
export const TOPICS = {
  /** 移动控制指令 */
  CMD_MOVE: `robot/${DEVICE_CONFIG.deviceId}/cmd/move`,
  /** 云台PTZ控制指令 */
  CMD_PTZ: `robot/${DEVICE_CONFIG.deviceId}/cmd/ptz`,
  /** 任务控制指令 */
  CMD_TASK: `robot/${DEVICE_CONFIG.deviceId}/cmd/task`,
  /** 机器人状态上报 */
  STATUS_REPORT: `robot/${DEVICE_CONFIG.deviceId}/status/report`,
  /** 异常报警上报 */
  ALARM_REPORT: `robot/${DEVICE_CONFIG.deviceId}/alarm/report`,
  /** 任务状态反馈 */
  TASK_FEEDBACK: `robot/${DEVICE_CONFIG.deviceId}/task/feedback`,
  /** 状态切换指令 */
  CMD_STATE: `robot/${DEVICE_CONFIG.deviceId}/cmd/state`,
  /** 设置同步 */
  CMD_SETTINGS: `robot/${DEVICE_CONFIG.deviceId}/cmd/settings`,
  /** 设备注册/心跳 */
  DEVICE_HEARTBEAT: `robot/${DEVICE_CONFIG.deviceId}/device/heartbeat`,
  /** 健康数据上报 */
  HEALTH_DATA: `robot/${DEVICE_CONFIG.deviceId}/health/data`,
  /** 用药提醒 */
  MEDICATION_REMINDER: `robot/${DEVICE_CONFIG.deviceId}/reminder/medication`,
  /** 运动提醒 */
  EXERCISE_REMINDER: `robot/${DEVICE_CONFIG.deviceId}/reminder/exercise`,
  /** 相机图像 */
  CAMERA_IMAGE: `robot/${DEVICE_CONFIG.deviceId}/camera/image`,
  /** 视频流地址上报 */
  CAMERA_STREAM_INFO: `robot/${DEVICE_CONFIG.deviceId}/camera/stream_info`,
  /** 电量上报 */
  VOLTAGES: `robot/${DEVICE_CONFIG.deviceId}/voltages`,
} as const

// ============ 云端 API 配置 ============
export const CLOUD_API = {
  baseUrl: 'https://api.example.com/v1',
  register: '/auth/register',
  login: '/auth/login',
  logout: '/auth/logout',
  userInfo: '/user/info',
  changePassword: '/user/password',
  deviceList: '/device/list',
  deviceBind: '/device/bind',
  deviceUnbind: '/device/unbind',
  deviceDetail: '/device/detail',
  historyData: '/data/history',
  alarmHistory: '/alarm/history',
  mapUpload: '/map/upload',
  mapList: '/map/list',
  mapDetail: '/map/:id',
  mapDelete: '/map/:id',
  mapDownload: '/map/:id/file',
} as const

// ============ 控制指令 JSON 格式 ============
export interface MoveCommand {
  cmdType: 'move'
  action: 'forward' | 'backward' | 'left' | 'right' | 'stop'
  speed: number
}

// 新增云台PTZ指令结构
export interface PTZCommand {
  cmdType: 'ptz'
  pan: number
  tilt: number
}

export interface TaskCommand {
  cmdType: 'clean' | 'mop' | 'charge' | 'custom'
  action: 'start' | 'stop'
  taskName?: string
}

export interface StateCommand {
  cmdType: 'state'
  targetState: 0 | 1 | 4 | 5 | 6 | 7 | 8
  action?: 'pause' | 'cancel' | 'exit'
}

export interface SettingsCommand {
  cmdType: 'settings'
  settings: {
    patrolInterval?: number
    chargingTime?: string
    batteryThreshold?: number
    manualTimeout?: number
  }
}

// ============ 状态上报 JSON 格式 ============
export interface RobotStatus {
  deviceId: string
  battery: number | null
  signal: 'strong' | 'medium' | 'weak'
  state: 'idle' | 'moving' | 'cleaning' | 'mopping' | 'charging' | 'error'
  currentTask?: string
  nucStatus: 'running' | 'stopped' | 'error'
  online: boolean
  timestamp: number
}

// ============ 异常报警 JSON 格式 ============
export interface AlarmData {
  alarmId: string
  deviceId: string
  type: 'low_battery' | 'obstacle' | 'hardware_error' | 'offline' | 'fall_detected'
  level: 'info' | 'warning' | 'critical'
  message: string
  timestamp: number
}

// ============ 健康数据格式 ============
export interface HealthData {
  deviceId: string
  sleepScore?: number
  steps?: number
  heartRate?: number
  bloodPressure?: { systolic: number; diastolic: number }
  timestamp: number
}

// ============ 电量上报数据格式 ============
export interface VoltageData {
  deviceId: string
  timestamp: number
  voltages: number
}

// ============ 视频流地址上报格式 ============
export interface CameraStreamInfo {
  deviceId: string
  whepUrl: string
  wsUrl: string
  timestamp: number
}