import { CLOUD_API } from '@/config/mqtt.config'
import type { MapInfo, MapUploadRequest } from '@/types/map.types'

/** 获取 Supabase 认证令牌用于 API 鉴权 */
function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  try {
    const storageKey = Object.keys(localStorage).find(k =>
      k.startsWith('sb-') && k.endsWith('-auth-token')
    )
    if (storageKey) {
      const data = JSON.parse(localStorage.getItem(storageKey) || '{}')
      const token = data?.access_token
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
    }
  } catch {
    // ignore auth errors
  }
  return headers
}

/** API 基础 URL */
function apiUrl(path: string): string {
  return `${CLOUD_API.baseUrl}${path}`
}

/** 上传地图文件 */
export async function uploadMap(request: MapUploadRequest): Promise<MapInfo> {
  const formData = new FormData()
  formData.append('file', request.file)
  formData.append('name', request.name)
  formData.append('metadata', JSON.stringify(request.metadata))
  if (request.imageFile) {
    formData.append('image', request.imageFile)
  }

  const res = await fetch(apiUrl(CLOUD_API.mapUpload), {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
      // 不设置 Content-Type，让浏览器自动设置 multipart/form-data + boundary
    },
    body: formData,
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`上传地图失败: ${res.status} ${res.statusText}${text ? ` - ${text}` : ''}`)
  }

  return res.json()
}

/** 获取地图列表 */
export async function getMapList(): Promise<MapInfo[]> {
  const res = await fetch(apiUrl(CLOUD_API.mapList), {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  if (!res.ok) {
    throw new Error(`获取地图列表失败: ${res.status} ${res.statusText}`)
  }

  return res.json()
}

/** 获取地图详情 */
export async function getMapDetail(mapId: string): Promise<MapInfo> {
  const path = CLOUD_API.mapDetail.replace(':id', encodeURIComponent(mapId))
  const res = await fetch(apiUrl(path), {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  if (!res.ok) {
    throw new Error(`获取地图详情失败: ${res.status} ${res.statusText}`)
  }

  return res.json()
}

/** 删除地图 */
export async function deleteMap(mapId: string): Promise<void> {
  const path = CLOUD_API.mapDelete.replace(':id', encodeURIComponent(mapId))
  const res = await fetch(apiUrl(path), {
    method: 'DELETE',
    headers: getAuthHeaders(),
  })

  if (!res.ok) {
    throw new Error(`删除地图失败: ${res.status} ${res.statusText}`)
  }
}

/** 下载 PGM 文件 */
export async function downloadPgmFile(mapId: string): Promise<Blob> {
  const path = CLOUD_API.mapDownload.replace(':id', encodeURIComponent(mapId))
  const res = await fetch(apiUrl(path), {
    method: 'GET',
    headers: getAuthHeaders(),
  })

  if (!res.ok) {
    throw new Error(`下载地图失败: ${res.status} ${res.statusText}`)
  }

  return res.blob()
}

/** 检查 API 是否已配置（非占位地址） */
export function isMapApiConfigured(): boolean {
  return !CLOUD_API.baseUrl.includes('api.example.com')
}
