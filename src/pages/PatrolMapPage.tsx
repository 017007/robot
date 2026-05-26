import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  Map,
  Navigation,
  Locate,
  RefreshCw,
  Clock,
  CheckCircle2,
  Home,
  Pause,
  Play,
  AlertTriangle,
  Upload,
  X,
  Edit3,
  Save,
  Loader2,
  Plus,
  XCircle,
  Cloud,
  HardDrive,
  Trash2,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useRobotStore } from '@/store/robot.store'
import { mqttService } from '@/services/mqtt.service'
import { TOPICS } from '@/config/mqtt.config'
import { useToastStore } from '@/store/toast.store'
import type { MapMode, MapInfo } from '@/types/map.types'
import { uploadMap, getMapList, deleteMap, isMapApiConfigured } from '@/services/map-api.service'

interface PatrolPoint {
  id: string
  name: string
  x: number
  y: number
  status: 'pending' | 'current' | 'checked' | 'error'
  time: string
}

const defaultPatrolPoints = [
  { id: 'p1', name: '入口大门', x: 20, y: 30 },
  { id: 'p2', name: '走廊A区', x: 40, y: 30 },
  { id: 'p3', name: '配电室', x: 42, y: 38 },
  { id: 'p4', name: '监控室', x: 60, y: 38 },
  { id: 'p5', name: '仓库入口', x: 80, y: 50 },
]

export function PatrolMapPage() {
  const navigate = useNavigate()
  const { status, mqttConnected } = useRobotStore()
  const addToast = useToastStore((s) => s.addToast)
  const mapRef = useRef<HTMLDivElement>(null)
  const localFileRef = useRef<HTMLInputElement>(null)
  const cloudFileRef = useRef<HTMLInputElement>(null)

  const [robotPosition, setRobotPosition] = useState({ x: 42, y: 38 })
  const [patrolPoints, setPatrolPoints] = useState<PatrolPoint[]>(() =>
    defaultPatrolPoints.map(p => ({
      ...p,
      status: 'pending',
      time: '--:--'
    }))
  )
  const [historyTrack, setHistoryTrack] = useState<{ x: number; y: number }[]>([])
  const [viewMode, setViewMode] = useState<'realtime' | 'history'>('realtime')
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null)
  const [uploadedMap, setUploadedMap] = useState<string | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [draggingPoint, setDraggingPoint] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isReturningHome, setIsReturningHome] = useState(false)

  const [showAddPoint, setShowAddPoint] = useState(false)
  const [newPointName, setNewPointName] = useState('')
  const [tempPoint, setTempPoint] = useState<{ x: number; y: number } | null>(null)

  const [chargingStation, setChargingStation] = useState(() => {
    const saved = localStorage.getItem('charging_station')
    if (saved) {
      try {
        return JSON.parse(saved)
      } catch {}
    }
    return { x: 20, y: 20 }
  })

  // ---- 双模式状态 ----
  const [mapMode, setMapMode] = useState<MapMode>('local')
  const [cloudMaps, setCloudMaps] = useState<MapInfo[]>([])
  const [isLoadingMaps, setIsLoadingMaps] = useState(false)
  const [showCloudUpload, setShowCloudUpload] = useState(false)
  const [uploading, setUploading] = useState(false)
  // 云端上传表单
  const [cloudMapName, setCloudMapName] = useState('')
  const [cloudPgFile, setCloudPgFile] = useState<File | null>(null)
  const [cloudImageFile, setCloudImageFile] = useState<File | null>(null)
  const [cloudResolution, setCloudResolution] = useState('0.05')
  const [cloudOriginX, setCloudOriginX] = useState('0')
  const [cloudOriginY, setCloudOriginY] = useState('0')
  const [cloudOriginTheta, setCloudOriginTheta] = useState('0')

  const stableAddToast = useCallback(addToast, [addToast])

  // 加载本地缓存地图与点位
  useEffect(() => {
    const savedMap = localStorage.getItem('uploaded_map')
    const savedPoints = localStorage.getItem('patrol_points')
    if (savedMap) setUploadedMap(savedMap)
    if (savedPoints) {
      try {
        const points = JSON.parse(savedPoints)
        setPatrolPoints(points.map((p: any) => ({
          ...p,
          status: 'pending',
          time: '--:--'
        })))
      } catch (e) {}
    }
  }, [])

  // 接收MQTT位置点位数据
  useEffect(() => {
    if (!mqttConnected) return

    const unsub = mqttService.onMessage(
      TOPICS.STATUS_REPORT,
      (_topic, payload) => {
        try {
          const data = JSON.parse(payload)
          if (data.x !== undefined && data.y !== undefined) {
            setRobotPosition({ x: data.x, y: data.y })
            setHistoryTrack(prev => [...prev.slice(-100), { x: data.x, y: data.y }])

            if (isReturningHome) {
              const dx = Math.abs(data.x - chargingStation.x)
              const dy = Math.abs(data.y - chargingStation.y)
              if (dx < 2 && dy < 2) {
                setIsReturningHome(false)
                stableAddToast('机器人已到达充电点', 'success')
              }
            }
          }

          if (data.pointId) {
            setPatrolPoints(prev =>
              prev.map(p =>
                p.id === data.pointId
                  ? {
                      ...p,
                      status: data.status,
                      time: new Date().toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    }
                  : p
              )
            )
          }
        } catch (e) {}
      }
    )

    return () => unsub?.()
  }, [mqttConnected, isReturningHome, stableAddToast, chargingStation])

  // 修复版本地上传 兼容P2/P5 PGM+常规图片
  const handleLocalMapUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    e.target.value = ''
    if (file.size > 8 * 1024 * 1024) {
      stableAddToast('文件不能超过 8MB', 'error')
      return
    }

    const name = file.name.toLowerCase()
    const isPgFile = name.endsWith('.pgm')
    const isImage = ['image/jpeg', 'image/png', 'image/jpg', 'image/bmp'].includes(file.type)

    if (!isPgFile && !isImage) {
      stableAddToast('只支持 JPG、PNG、BMP、PGM 格式', 'error')
      return
    }

    // 普通图片处理
    if (!isPgFile) {
      const reader = new FileReader()
      reader.onload = (ev) => {
        const url = ev.target?.result as string
        setUploadedMap(url)
        localStorage.setItem('uploaded_map', url)
        stableAddToast('地图预览成功', 'success')
      }
      reader.onerror = () => stableAddToast('图片读取失败', 'error')
      reader.readAsDataURL(file)
      return
    }

    // PGM解析 兼容P2 ASCII / P5 二进制
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const arrayBuf = ev.target?.result as ArrayBuffer
        const data = new Uint8Array(arrayBuf)
        let ptr = 0

        const skipWhitespaceAndComments = () => {
          while (ptr < data.length) {
            const c = data[ptr]
            if (c === 35) {
              while (ptr < data.length && data[ptr] !== 10) ptr++
            } else if (c === 9 || c === 10 || c === 13 || c === 32) {
              ptr++
            } else {
              break
            }
          }
        }

        skipWhitespaceAndComments()
        const magic = String.fromCharCode(data[ptr], data[ptr + 1])
        ptr += 2

        if (magic !== 'P2' && magic !== 'P5') {
          stableAddToast('不是有效的PGM文件（仅支持P2/P5）', 'error')
          return
        }

        skipWhitespaceAndComments()
        let wStr = ''
        while (ptr < data.length && !/[\s#]/.test(String.fromCharCode(data[ptr]))) {
          wStr += String.fromCharCode(data[ptr++])
        }
        const width = parseInt(wStr)

        skipWhitespaceAndComments()
        let hStr = ''
        while (ptr < data.length && !/[\s#]/.test(String.fromCharCode(data[ptr]))) {
          hStr += String.fromCharCode(data[ptr++])
        }
        const height = parseInt(hStr)

        skipWhitespaceAndComments()
        let maxStr = ''
        while (ptr < data.length && !/[\s#]/.test(String.fromCharCode(data[ptr]))) {
          maxStr += String.fromCharCode(data[ptr++])
        }
        const maxVal = parseInt(maxStr)

        skipWhitespaceAndComments()

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('无法获取画布')

        const imgData = ctx.createImageData(width, height)
        const pixelCount = width * height

        if (magic === 'P5') {
          for (let i = 0; i < pixelCount && ptr < data.length; i++) {
            const val = data[ptr++]
            const gray = Math.floor((val / maxVal) * 255)
            const p = i * 4
            imgData.data[p] = gray
            imgData.data[p + 1] = gray
            imgData.data[p + 2] = gray
            imgData.data[p + 3] = 255
          }
        } else {
          let idx = 0
          while (ptr < data.length && idx < pixelCount) {
            skipWhitespaceAndComments()
            let numStr = ''
            while (ptr < data.length && !/[\s#]/.test(String.fromCharCode(data[ptr]))) {
              numStr += String.fromCharCode(data[ptr++])
            }
            const val = parseInt(numStr)
            const gray = Math.floor((val / maxVal) * 255)
            const p = idx * 4
            imgData.data[p] = gray
            imgData.data[p + 1] = gray
            imgData.data[p + 2] = gray
            imgData.data[p + 3] = 255
            idx++
          }
        }

        ctx.putImageData(imgData, 0, 0)
        const url = canvas.toDataURL('image/png')
        setUploadedMap(url)
        localStorage.setItem('uploaded_map', url)
        stableAddToast('PGM地图预览成功', 'success')
      } catch (e) {
        console.error('PGM解析错误', e)
        stableAddToast('PGM解析失败，文件损坏或格式不符', 'error')
      }
    }
    reader.onerror = () => stableAddToast('PGM文件读取失败', 'error')
    reader.readAsArrayBuffer(file)
  }

  const handleClearLocalMap = () => {
    setUploadedMap(null)
    localStorage.removeItem('uploaded_map')
    stableAddToast('已清除地图', 'info')
  }

  // ---- 云端地图操作 ----
  const loadCloudMaps = useCallback(async () => {
    if (!isMapApiConfigured()) {
      stableAddToast('云端 API 未配置，请在 mqtt.config.ts 中设置 baseUrl', 'warning')
      return
    }
    setIsLoadingMaps(true)
    try {
      const maps = await getMapList()
      setCloudMaps(maps)
    } catch (e) {
      stableAddToast('获取地图列表失败: ' + (e instanceof Error ? e.message : String(e)), 'error')
    } finally {
      setIsLoadingMaps(false)
    }
  }, [stableAddToast])

  // 切换到云端模式时自动加载
  useEffect(() => {
    if (mapMode === 'cloud' && isMapApiConfigured()) {
      loadCloudMaps()
    }
  }, [mapMode, loadCloudMaps])

  const handleCloudUpload = async () => {
    if (!cloudPgFile) {
      stableAddToast('请选择 PGM 地图文件', 'error')
      return
    }
    if (!cloudMapName.trim()) {
      stableAddToast('请输入地图名称', 'error')
      return
    }

    setUploading(true)
    try {
      const metadata = {
        image: cloudPgFile.name,
        resolution: parseFloat(cloudResolution) || 0.05,
        origin: [
          parseFloat(cloudOriginX) || 0,
          parseFloat(cloudOriginY) || 0,
          parseFloat(cloudOriginTheta) || 0,
        ] as [number, number, number],
        negate: 0,
        occupied_thresh: 0.65,
        free_thresh: 0.196,
      }

      await uploadMap({
        name: cloudMapName.trim(),
        file: cloudPgFile,
        metadata,
        imageFile: cloudImageFile || undefined,
      })

      stableAddToast('地图上传成功', 'success')
      setShowCloudUpload(false)
      resetCloudForm()
      loadCloudMaps()
    } catch (e) {
      stableAddToast('上传失败: ' + (e instanceof Error ? e.message : String(e)), 'error')
    } finally {
      setUploading(false)
    }
  }

  const resetCloudForm = () => {
    setCloudMapName('')
    setCloudPgFile(null)
    setCloudImageFile(null)
    setCloudResolution('0.05')
    setCloudOriginX('0')
    setCloudOriginY('0')
    setCloudOriginTheta('0')
  }

  const handleLoadCloudMap = (map: MapInfo) => {
    setUploadedMap(map.imageUrl)
    stableAddToast(`已加载地图：${map.name}`, 'success')
  }

  const handleDeleteCloudMap = async (mapId: string, name: string) => {
    try {
      await deleteMap(mapId)
      stableAddToast(`已删除地图：${name}`, 'info')
      setCloudMaps(prev => prev.filter(m => m.id !== mapId))
      if (uploadedMap && cloudMaps.find(m => m.id === mapId)?.imageUrl === uploadedMap) {
        setUploadedMap(null)
      }
    } catch (e) {
      stableAddToast('删除失败: ' + (e instanceof Error ? e.message : String(e)), 'error')
    }
  }

  const handleCloudFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.name.endsWith('.pgm')) {
      setCloudPgFile(file)
      const name = file.name.replace(/\.pgm$/i, '')
      if (!cloudMapName) setCloudMapName(name)
    } else if (['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
      setCloudImageFile(file)
    }
    e.target.value = ''
  }

  // ---- 拖拽点位 ----
  const handleDragStart = (type: 'point' | 'charger', id: string, e: React.MouseEvent | React.TouchEvent) => {
    if (!editMode) return
    e.preventDefault()
    setDraggingPoint(type === 'point' ? id : 'charger')
  }

  const handleDragMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!draggingPoint || !mapRef.current) return
    const rect = mapRef.current.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100))

    if (draggingPoint === 'charger') {
      setChargingStation({ x, y })
    } else {
      setPatrolPoints(prev =>
        prev.map(p => (p.id === draggingPoint ? { ...p, x, y } : p))
      )
    }
  }

  const handleDragEnd = () => {
    setDraggingPoint(null)
  }

  // ---- 新增巡逻点 ----
  const handleAddPointClick = () => {
    if (!editMode) {
      stableAddToast('请先进入编辑模式', 'warning')
      return
    }
    setTempPoint({ x: 50, y: 50 })
    setShowAddPoint(true)
  }

  const handleAddPointConfirm = () => {
    if (!tempPoint) return
    if (!newPointName.trim()) {
      stableAddToast('请输入巡逻点名称', 'error')
      return
    }
    const newPoint: PatrolPoint = {
      id: 'p_' + Date.now(),
      name: newPointName,
      x: tempPoint.x,
      y: tempPoint.y,
      status: 'pending',
      time: '--:--'
    }
    setPatrolPoints(prev => [...prev, newPoint])
    setShowAddPoint(false)
    setTempPoint(null)
    setNewPointName('')
    stableAddToast(`已添加：${newPointName}`, 'success')
  }

  const handleDeletePoint = (id: string, name: string) => {
    setPatrolPoints(prev => prev.filter(p => p.id !== id))
    stableAddToast(`已删除：${name}`, 'info')
  }

  // ---- 保存/取消编辑 ----
  const handleSaveAll = () => {
    const points = patrolPoints.map(({ id, name, x, y }) => ({ id, name, x, y }))
    localStorage.setItem('patrol_points', JSON.stringify(points))
    localStorage.setItem('charging_station', JSON.stringify(chargingStation))
    setEditMode(false)
    stableAddToast('巡逻点 + 充电座位置已保存', 'success')
  }

  const handleCancelEdit = () => {
    const savedPoints = localStorage.getItem('patrol_points')
    const savedCharger = localStorage.getItem('charging_station')
    if (savedPoints) {
      try {
        setPatrolPoints(JSON.parse(savedPoints).map((p: any) => ({
          ...p,
          status: 'pending',
          time: '--:--'
        })))
      } catch {}
    }
    if (savedCharger) {
      try {
        setChargingStation(JSON.parse(savedCharger))
      } catch {}
    }
    setEditMode(false)
    setDraggingPoint(null)
    setTempPoint(null)
    setShowAddPoint(false)
  }

  // ---- 指令下发 ----
  const sendTaskCmd = (action: string, taskName: string = "") => {
    if (!mqttConnected) {
      stableAddToast('设备离线', 'error')
      return false
    }
    return mqttService.publish(TOPICS.CMD_TASK, {
      cmdType: "task",
      action: action,
      taskName: taskName
    })
  }

  const handleRefresh = async () => {
    if (!mqttConnected) {
      stableAddToast('设备离线，无法刷新', 'error')
      return
    }
    setIsRefreshing(true)
    await new Promise(r => setTimeout(r, 800))
    setIsRefreshing(false)
    stableAddToast('巡逻数据已刷新', 'success')
  }

  const handleGoHome = () => {
    if (!mqttConnected) {
      stableAddToast('设备离线，无法返航', 'error')
      return
    }
    setIsReturningHome(true)
    const ok = sendTaskCmd("start", "return_home")
    if (ok) {
      stableAddToast('已启动自动返航', 'success')
    } else {
      setIsReturningHome(false)
      stableAddToast('返航指令发送失败', 'error')
    }
  }

  const handlePause = () => {
    setIsReturningHome(false)
    sendTaskCmd("pause", "patrol")
    stableAddToast('已暂停巡逻', 'success')
  }

  const handleResume = () => {
    sendTaskCmd("start", "patrol")
    stableAddToast('已继续巡逻', 'success')
  }

  const patrolPathPoints = patrolPoints.map(p => `${p.x}% ${p.y}%`).join(' ')
  const completedPathPoints = patrolPoints.length > 0 
    ? patrolPoints
        .filter((_, i, arr) => {
          const firstCurrent = arr.findIndex(p => p.status === 'current' || p.status === 'checked')
          return i <= firstCurrent || firstCurrent === -1
        })
        .map(p => `${p.x}% ${p.y}%`)
        .join(' ')
    : ''

  const completed = patrolPoints.filter(p => p.status === 'checked').length
  const total = patrolPoints.length
  const progress = total ? Math.round((completed / total) * 100) : 0

  const handleUploadClick = () => {
    if (mapMode === 'cloud') {
      cloudFileRef.current?.click()
    } else {
      localFileRef.current?.click()
    }
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="w-10 h-10 flex items-center justify-center">
              <ChevronLeft className="h-6 w-6 text-foreground" />
            </button>
            <h1 className="text-lg font-bold text-foreground">巡逻地图</h1>
          </div>
          <div className={cn(
            'px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1',
            mqttConnected ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
          )}>
            {mqttConnected ? '在线' : '离线'}
          </div>
        </div>
        {/* 进度条 */}
        <div className="px-4 pb-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-muted-foreground">巡逻进度</span>
            <span className="text-xs font-medium text-primary">{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
            <div className="h-full bg-primary transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
        {/* 模式切换 Tab */}
        <div className="px-4 pb-3">
          <div className="flex bg-secondary/60 rounded-xl p-0.5">
            <button
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all',
                mapMode === 'local'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setMapMode('local')}
            >
              <HardDrive className="w-3.5 h-3.5" />
              本地地图
            </button>
            <button
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all',
                mapMode === 'cloud'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setMapMode('cloud')}
            >
              <Cloud className="w-3.5 h-3.5" />
              云端地图
            </button>
          </div>
        </div>
      </header>

      {/* 本地地图保存按钮 */}
      {mapMode === 'local' && uploadedMap && (
        <div className="px-4 mt-3">
          <Button size="sm" className="w-full rounded-xl" onClick={() => {
            localStorage.setItem('uploaded_map', uploadedMap!)
            stableAddToast('本地地图已保存', 'success')
          }}>
            <Save className="w-4 h-4 mr-1" />保存当前地图
          </Button>
        </div>
      )}

      <section className="px-4 mt-4">
        <div
          ref={mapRef}
          className="relative w-full h-[380px] bg-secondary/40 rounded-2xl overflow-hidden border border-border select-none"
          style={{
            backgroundImage: uploadedMap ? `url(${uploadedMap})` : 'none',
            backgroundSize: 'contain',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            cursor: editMode ? 'crosshair' : 'default',
            imageRendering: 'crisp-edges'
          }}
          onMouseMove={handleDragMove}
          onMouseUp={handleDragEnd}
          onMouseLeave={handleDragEnd}
          onTouchMove={handleDragMove}
          onTouchEnd={handleDragEnd}
        >
          {!uploadedMap && (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
              <Map className="w-16 h-16 opacity-20" />
            </div>
          )}

          {/* 充电座位置 */}
          <div
            className={cn(
              'absolute w-5 h-5 rounded-full bg-success transform -translate-x-1/2 -translate-y-1/2 transition-all',
              editMode && 'cursor-move shadow-lg shadow-success/50 scale-110'
            )}
            style={{ left: `${chargingStation.x}%`, top: `${chargingStation.y}%` }}
            onMouseDown={(e) => handleDragStart('charger', 'charger', e)}
            onTouchStart={(e) => handleDragStart('charger', 'charger', e)}
          />

          {/* 路线绘制 */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {patrolPathPoints && (
              <polyline points={patrolPathPoints} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5,5" />
            )}
            {completedPathPoints && (
              <polyline points={completedPathPoints} fill="none" stroke="#22c55e" strokeWidth="2" />
            )}
            {viewMode === 'history' && historyTrack.length > 0 && (
              <polyline points={historyTrack.map(p => `${p.x}% ${p.y}%`).join(' ')} fill="none" stroke="#3b82f6" strokeWidth="2" opacity="0.6" />
            )}
            {isReturningHome && (
              <polyline
                points={`${robotPosition.x}% ${robotPosition.y}% ${chargingStation.x}% ${chargingStation.y}%`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="3"
                strokeDasharray="8,8"
              />
            )}
          </svg>

          {/* 巡逻点位 */}
          {patrolPoints.map(point => (
            <div
              key={point.id}
              className={cn(
                'absolute rounded-full transform -translate-x-1/2 -translate-y-1/2 transition-all',
                editMode ? 'w-8 h-8 cursor-move' : 'w-4 h-4',
                point.status === 'checked' && 'bg-success',
                point.status === 'current' && 'bg-primary animate-pulse',
                point.status === 'pending' && 'bg-muted-foreground',
                point.status === 'error' && 'bg-destructive',
                selectedPoint === point.id && 'ring-4 ring-primary/30 scale-150',
                draggingPoint === point.id && 'scale-125 z-10 shadow-lg shadow-primary/30'
              )}
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
              onMouseDown={(e) => handleDragStart('point', point.id, e)}
              onTouchStart={(e) => handleDragStart('point', point.id, e)}
            />
          ))}

          {/* 机器人位置 */}
          <div
            className="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${robotPosition.x}%`, top: `${robotPosition.y}%` }}
          >
            <div className="relative">
              <div className="w-6 h-6 rounded-full bg-primary animate-ping opacity-30"></div>
              <div className="w-6 h-6 rounded-full bg-primary absolute inset-0 flex items-center justify-center">
                <Navigation className="w-3 h-3 text-white" />
              </div>
            </div>
          </div>

          {/* 右侧功能按钮 */}
          <div className="absolute right-3 bottom-3 flex flex-col gap-2">
            <Button size="icon" className="w-10 h-10 rounded-xl bg-primary text-white shadow-md hover:bg-primary/90 active:scale-95 transition-all" onClick={handleUploadClick}>
              <Upload className="w-5 h-5" />
            </Button>
            {uploadedMap && (
              <Button size="icon" className="w-10 h-10 rounded-xl bg-destructive text-white shadow-md hover:bg-destructive/90 active:scale-95 transition-all" onClick={mapMode === 'local' ? handleClearLocalMap : () => setUploadedMap(null)}>
                <X className="w-5 h-5" />
              </Button>
            )}
            {editMode && (
              <Button size="icon" className="w-10 h-10 rounded-xl bg-primary text-white shadow-md hover:bg-primary/90 active:scale-95 transition-all" onClick={handleAddPointClick}>
                <Plus className="w-5 h-5" />
              </Button>
            )}
            <Button size="icon" className={cn("w-10 h-10 rounded-xl bg-primary text-white shadow-md hover:bg-primary/90 active:scale-95 transition-all", editMode && "bg-primary/90")} onClick={() => setEditMode(!editMode)}>
              <Edit3 className="w-5 h-5" />
            </Button>
            <Button size="icon" className="w-10 h-10 rounded-xl bg-primary text-white shadow-md hover:bg-primary/90 active:scale-95 transition-all" onClick={() => setViewMode(viewMode === 'realtime' ? 'history' : 'realtime')}>
              {viewMode === 'realtime' ? <Navigation className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
            </Button>
            <Button size="icon" className="w-10 h-10 rounded-xl bg-primary text-white shadow-md hover:bg-primary/90 active:scale-95 transition-all" onClick={() => {
              setSelectedPoint(null)
              if (mapRef.current) {
                mapRef.current.scrollTo({
                  left: (robotPosition.x / 100) * mapRef.current.scrollWidth - mapRef.current.clientWidth / 2,
                  top: (robotPosition.y / 100) * mapRef.current.scrollHeight - mapRef.current.clientHeight / 2,
                  behavior: 'smooth'
                })
              }
            }}>
              <Locate className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* 本地模式文件选择器 移除accept限制 */}
      <input ref={localFileRef} type="file" className="hidden" onChange={handleLocalMapUpload} />
      {/* 云端模式文件选择器 */}
      <input ref={cloudFileRef} type="file" accept=".pgm,image/jpeg,image/png,image/jpg" className="hidden" onChange={handleCloudFileSelect} />

      {/* 云端地图列表 */}
      {mapMode === 'cloud' && (
        <section className="px-4 mt-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Cloud className="w-4 h-4" />
              云端地图
            </h2>
            <div className="flex items-center gap-2">
              {cloudPgFile && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 rounded-xl text-xs"
                  onClick={() => {
                    setCloudMapName(cloudPgFile.name.replace(/\.pgm$/i, ''))
                    setShowCloudUpload(true)
                  }}
                >
                  上传地图
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                className="h-8 rounded-xl text-xs"
                onClick={loadCloudMaps}
                disabled={isLoadingMaps}
              >
                {isLoadingMaps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>

          {cloudPgFile && (
            <Card className="p-2.5 rounded-xl border border-primary/30 bg-primary/5 mb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs">
                  <Map className="w-4 h-4 text-primary" />
                  <span className="text-foreground font-medium">{cloudPgFile.name}</span>
                  {cloudImageFile && <span className="text-muted-foreground">+ 底图</span>}
                </div>
                <button
                  className="text-muted-foreground hover:text-destructive transition-colors"
                  onClick={() => { setCloudPgFile(null); setCloudImageFile(null) }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </Card>
          )}

          {cloudMaps.length === 0 && !isLoadingMaps ? (
            <Card className="p-4 rounded-xl border-dashed">
              <div className="text-center text-muted-foreground">
                <p className="text-xs mb-1">暂无已上传的地图</p>
                <p className="text-xs opacity-60">点击上传按钮选择 PGM 文件</p>
              </div>
            </Card>
          ) : (
            <div className="space-y-2">
              {cloudMaps.map(map => (
                <Card
                  key={map.id}
                  className={cn(
                    'p-3 rounded-xl border cursor-pointer transition-all hover:bg-accent/5',
                    uploadedMap === map.imageUrl && 'border-primary'
                  )}
                  onClick={() => handleLoadCloudMap(map)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Map className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{map.name}</p>
                        <p className="text-xs text-muted-foreground">
                          分辨率 {map.resolution}m/px · {new Date(map.createdAt).toLocaleDateString('zh-CN')}
                        </p>
                      </div>
                    </div>
                    <button
                      className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors flex-shrink-0 ml-2"
                      onClick={(e) => { e.stopPropagation(); handleDeleteCloudMap(map.id, map.name) }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 云端上传弹窗 */}
      {showCloudUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl p-5 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-bold text-foreground mb-4">上传地图</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">地图名称</label>
                <input
                  type="text"
                  value={cloudMapName}
                  onChange={(e) => setCloudMapName(e.target.value)}
                  placeholder="例如：一楼导航地图"
                  className="w-full px-3 py-2.5 rounded-xl bg-secondary text-foreground text-sm outline-none border border-transparent focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">分辨率 (m/px)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={cloudResolution}
                    onChange={(e) => setCloudResolution(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-secondary text-foreground text-sm outline-none border border-transparent focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">原点 X</label>
                  <input
                    type="number"
                    step="0.1"
                    value={cloudOriginX}
                    onChange={(e) => setCloudOriginX(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-secondary text-foreground text-sm outline-none border border-transparent focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">原点 Y</label>
                  <input
                    type="number"
                    step="0.1"
                    value={cloudOriginY}
                    onChange={(e) => setCloudOriginY(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-secondary text-foreground text-sm outline-none border border-transparent focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">原点角度</label>
                  <input
                    type="number"
                    step="0.01"
                    value={cloudOriginTheta}
                    onChange={(e) => setCloudOriginTheta(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-secondary text-foreground text-sm outline-none border border-transparent focus:border-primary"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => { setShowCloudUpload(false); resetCloudForm() }}
                disabled={uploading}
              >
                取消
              </Button>
              <Button className="flex-1" onClick={handleCloudUpload} disabled={uploading}>
                {uploading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
                {uploading ? '上传中...' : '确认上传'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑模式底部按钮 */}
      {editMode && (
        <section className="px-4 mt-4">
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" className="rounded-xl" onClick={handleCancelEdit}>
              <X className="w-4 h-4 mr-1" />取消
            </Button>
            <Button className="rounded-xl" onClick={handleSaveAll}>
              <Save className="w-4 h-4 mr-1" />保存全部
            </Button>
          </div>
          <p className="text-xs text-muted-foreground text-center mt-2">💡 编辑模式：拖动调整点位，加号新增巡逻点</p>
        </section>
      )}

      {/* 新增巡逻点弹窗 */}
      {showAddPoint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl p-5 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-bold text-foreground mb-3">添加巡逻点</h3>
            <input
              type="text"
              value={newPointName}
              onChange={(e) => setNewPointName(e.target.value)}
              placeholder="输入巡逻点名称（如：二楼走廊）"
              className="w-full px-4 py-3 rounded-xl bg-secondary text-foreground mb-4 outline-none border border-transparent focus:border-primary"
              autoFocus
            />
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => { setShowAddPoint(false); setTempPoint(null) }}>
                取消
              </Button>
              <Button className="flex-1" onClick={handleAddPointConfirm}>
                确认添加
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 控制按钮区 */}
      {!editMode && (
        <section className="px-4 mt-4">
          <div className="grid grid-cols-3 gap-2">
            <Button 
              variant="secondary" 
              className={cn("rounded-xl", isReturningHome && "bg-amber-500 text-white")} 
              onClick={handleGoHome}
            >
              <Home className="w-4 h-4 mr-1" />
              {isReturningHome ? "返航中..." : "返航"}
            </Button>
            <Button variant="secondary" className="rounded-xl" onClick={handlePause}>
              <Pause className="w-4 h-4 mr-1" />暂停
            </Button>
            <Button variant="secondary" className="rounded-xl" onClick={handleResume}>
              <Play className="w-4 h-4 mr-1" />继续
            </Button>
          </div>
        </section>
      )}

      {/* 巡逻点进度列表 */}
      <section className="px-4 mt-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground">巡逻点进度</h2>
          <Button variant="secondary" size="sm" className="h-8 rounded-xl text-xs" onClick={handleRefresh} disabled={isRefreshing}>
            {isRefreshing ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 mr-1" />}
            {isRefreshing ? '刷新中...' : '刷新'}
          </Button>
        </div>
        <div className="space-y-2">
          {patrolPoints.map(point => (
            <Card key={point.id} className={cn("p-3 rounded-xl border cursor-pointer transition-all hover:bg-accent/5", selectedPoint === point.id && "border-primary")}
              onClick={() => {
                setSelectedPoint(point.id)
                if (mapRef.current) {
                  mapRef.current.scrollTo({
                    left: (point.x / 100) * mapRef.current.scrollWidth - mapRef.current.clientWidth / 2,
                    top: (point.y / 100) * mapRef.current.scrollHeight - mapRef.current.clientHeight / 2,
                    behavior: 'smooth'
                  })
                }
              }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center",
                    point.status === 'checked' ? "bg-success/15 text-success" :
                    point.status === 'current' ? "bg-primary/15 text-primary" :
                    point.status === 'error' ? "bg-destructive/15 text-destructive" :
                    "bg-secondary text-muted-foreground"
                  )}>
                    {point.status === 'checked' ? <CheckCircle2 className="w-4 h-4" /> :
                     point.status === 'current' ? <Navigation className="w-4 h-4" /> :
                     point.status === 'error' ? <AlertTriangle className="w-4 h-4" /> :
                     <Map className="w-4 h-4" />}
                  </div>
                  <div><p className="text-sm font-medium">{point.name}</p></div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{point.time}</span>
                  </div>
                  {editMode && (
                    <button 
                      className="w-7 h-7 flex items-center justify-center text-destructive hover:bg-destructive/10 rounded-full"
                      onClick={(e) => { e.stopPropagation(); handleDeletePoint(point.id, point.name) }}
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 底部状态卡片 */}
      <section className="px-4 mt-6">
        <Card className="border p-4 rounded-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">机器人状态</p>
              <p className="text-sm font-medium mt-0.5">
                {isReturningHome ? '自动返航中' : status.online ? '待机中' : '设备离线'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">已巡检</p>
              <p className="text-sm font-medium mt-0.5 text-primary">{completed} / {total} 个点</p>
            </div>
          </div>
        </Card>
      </section>
    </div>
  )
}