/** WHEP WebRTC 连接状态 */
export type WhepConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error'

/** 视频流连接错误 */
export interface WhepError {
  message: string
  code?: string
  detail?: unknown
}

/** WHEP 播放器配置 */
export interface WhepPlayerConfig {
  /** ICE 服务器列表（用于 NAT 穿透） */
  iceServers: RTCIceServer[]
  /** 是否自动连接（默认 true） */
  autoConnect: boolean
}

/** 默认 ICE 服务器配置 */
export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
]
