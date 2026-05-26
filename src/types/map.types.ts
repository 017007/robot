/** PGM 元数据（对应 .yaml 文件内容） */
export interface PgmMetadata {
  /** 地图文件名，如 "map.pgm" */
  image: string
  /** 地图分辨率（米/像素），如 0.05 */
  resolution: number
  /** 地图原点 [x, y, theta] */
  origin: [number, number, number]
  /** 0 或 1 */
  negate: number
  /** 占用阈值 */
  occupied_thresh: number
  /** 空闲阈值 */
  free_thresh: number
}

/** 地图上传请求 */
export interface MapUploadRequest {
  /** 地图名称 */
  name: string
  /** PGM 文件 */
  file: File
  /** 解析后的 YAML 元数据 */
  metadata: PgmMetadata
  /** 对应的 JPG/PNG 底图（可选，用于 UI 显示） */
  imageFile?: File
}

/** 地图信息（从 API 返回） */
export interface MapInfo {
  id: string
  name: string
  resolution: number
  origin: [number, number, number]
  width: number
  height: number
  imageUrl: string
  thumbUrl?: string
  createdAt: string
  updatedAt: string
}

/** 地图上传模式 */
export type MapMode = 'local' | 'cloud'

/** 本地模式存储的地图数据 */
export interface LocalMapData {
  id: string
  name: string
  imageDataUrl: string
  pgmDataUrl?: string
  metadata?: PgmMetadata
  createdAt: number
}
