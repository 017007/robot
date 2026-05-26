import { useState, useEffect, useRef } from 'react'
import Hls from 'hls.js'
import {
  Home,
  BatteryFull,
  BatteryMedium,
  BatteryLow,
  Wifi,
  WifiOff,
  Signal,
  ChevronLeft,
  Play,
  Pause,
  XCircle,
  LogOut,
  RotateCcw,
  AlertTriangle,
  RefreshCw
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useRobotStore } from '@/store/robot.store'
import { useToastStore } from '@/store/toast.store'
import { cn } from '@/lib/utils'
import { mqttService } from '@/services/mqtt.service'
import { TOPICS } from '@/config/mqtt.config'
import { JoystickControl } from '@/components/control/JoystickControl'
import type { JoystickOutput } from '@/types/joystick.types'
import { STATE_LABELS, STATE_COLORS, STATE_BG_COLORS } from '@/types/robot-state.types'

export function ControlPage() {
  const navigate = useNavigate()
  const {
    status, mqttConnected, addControlLog, updateStatus,
    robotState, sendStateCommand, recordManualActivity,
    settings,
  } = useRobotStore()
  const addToast = useToastStore((s) => s.addToast)
  const [showNewTask, setShowNewTask] = useState(false)
  const [newTaskName, setNewTaskName] = useState('')
  const [videoRefreshKey, setVideoRefreshKey] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [videoError, setVideoError] = useState(false)

  // 视频DOM引用 + HLS实例缓存
  const videoRef = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)

  // ========== 修复1：修正为 MediaMTX 真实 HLS 端口 8889 ==========
  const HLS_URL = "/hls/ROBOT_001/index.m3u8"

  // 销毁HLS实例
  const destroyHls = () => {
    if (hlsRef.current) {
      hlsRef.current.destroy()
      hlsRef.current = null
    }
  }

  // 初始化HLS播放器
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    setVideoError(false)

    // 兼容现代浏览器 + Safari原生HLS
    if (Hls.isSupported()) {
      const hls = new Hls({
        maxBufferLength: 10,
        maxMaxBufferLength: 20
      })
      hlsRef.current = hls

      hls.loadSource(HLS_URL)
      hls.attachMedia(video)

      // 流加载成功
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setVideoError(false)
        video.play().catch(() => console.log('自动播放被浏览器策略阻止'))
      })

      // 播放异常
      hls.on(Hls.Events.ERROR, (_, data) => {
        console.error('HLS Play Error: ', data)
        if (data.fatal) {
          setVideoError(true)
        }
      })
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari 原生支持
      video.src = HLS_URL
      video.play().catch(() => console.log('自动播放被浏览器策略阻止'))
      video.addEventListener('error', () => setVideoError(true))
    } else {
      setVideoError(true)
    }

    // 组件卸载 / 刷新时销毁实例
    return () => {
      destroyHls()
    }
  }, [videoRefreshKey])

  // 视频刷新重连
  const refreshVideoStream = () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    destroyHls()
    setVideoRefreshKey(prev => prev + 1)
    addToast('正在重新连接视频流...', 'info')

    setTimeout(() => {
      setIsRefreshing(false)
    }, 800)
  }

  // MQTT 设备状态监听
  useEffect(() => {
    if (!mqttConnected) return

    const unsubStatus = mqttService.onMessage(TOPICS.STATUS_REPORT, (_topic, payload) => {
      try {
        const data = JSON.parse(payload)
        updateStatus({
          online: true,
          battery: data.battery ?? 0,
          signal: data.signal ?? 'weak',
        })
        if (data.robotState !== undefined && typeof data.robotState === 'number') {
          useRobotStore.getState().updateRobotState(data.robotState, { battery: data.battery })
        }
      } catch (e) {
        console.error('状态解析异常', e)
      }
    })

    return () => unsubStatus?.()
  }, [mqttConnected, updateStatus])

  // 低电量提醒
  useEffect(() => {
    if (!mqttConnected) return
    if (status.battery <= 0) return
    if (status.battery <= settings.batteryThreshold) {
      if (robotState === 1) {
        addToast(`电量 ${status.battery}%，低于阈值，自动取消巡逻返回充电`, 'warning')
        sendStateCommand(7)
      } else if (robotState === 0) {
        addToast(`电量 ${status.battery}%，低于阈值，开始充电`, 'warning')
        sendStateCommand(7)
      }
    }
  }, [status.battery, settings.batteryThreshold, robotState, mqttConnected, addToast, sendStateCommand])

  // 底盘指令
  const sendMove = (action: string, speed: number = 50) => {
    if (!mqttConnected) return false
    const moveCmd = { cmdType: "move", action, speed }
    return mqttService.publish(TOPICS.CMD_MOVE, moveCmd)
  }

  // 云台指令
  const sendPTZ = (pan: number, tilt: number) => {
    if (!mqttConnected) return false
    const ptzCmd = { cmdType: "ptz", pan, tilt }
    return mqttService.publish(TOPICS.CMD_PTZ, ptzCmd)
  }

  const handleDirection = (direction: 'forward' | 'backward' | 'left' | 'right' | 'stop', speed: number = 50) => {
    if (!mqttConnected) {
      addToast('设备离线，指令发送失败', 'error')
      return
    }
    const textMap: Record<string, string> = {
      forward: '前进', backward: '后退', left: '左转', right: '右转', stop: '停止',
    }
    const text = textMap[direction] || '未知操作'
    const ok = sendMove(direction, speed)

    addControlLog({
      id: `log_${Date.now()}`,
      type: direction === 'stop' ? '手动移动' : '底盘摇杆控制',
      detail: direction === 'stop' ? text : `${text} 速度 ${speed}%`,
      timestamp: Date.now(),
      success: ok,
    })

    if (direction !== 'stop') {
      addToast(ok ? `底盘指令：${text}` : '发送失败', ok ? 'success' : 'error')
    }
  }

  const handleChassisJoystick = (output: JoystickOutput) => {
    if (robotState !== 4) {
      if (robotState === 0) {
        sendStateCommand(4)
      } else if (robotState === 1) {
        // ========== 修复2：移除字符串参数，仅传状态码，解决TS报错 ==========
        sendStateCommand(4)
      } else {
        addToast('当前状态不允许手动控制', 'warning')
        return
      }
    }
    recordManualActivity()
    handleDirection(output.direction, output.speed)
  }

  const handleChassisStop = () => handleDirection('stop')

  const handlePTZJoystick = (output: JoystickOutput) => {
    if (!mqttConnected) {
      addToast('设备离线，云台指令发送失败', 'error')
      return
    }
    recordManualActivity()
    let pan = 0, tilt = 0, dirText = ''
    switch (output.direction) {
      case 'left': pan = -output.speed; dirText = '云台左转'; break
      case 'right': pan = output.speed; dirText = '云台右转'; break
      case 'forward': tilt = output.speed; dirText = '云台上仰'; break
      case 'backward': tilt = -output.speed; dirText = '云台下俯'; break
      default: pan = 0; tilt = 0; dirText = '云台停止'
    }
    const ok = sendPTZ(pan, tilt)
    addControlLog({
      id: `log_${Date.now()}`,
      type: '云台摇杆控制',
      detail: `${dirText} 速度 ${output.speed}%`,
      timestamp: Date.now(),
      success: ok,
    })
    if (output.direction !== 'stop') {
      addToast(ok ? `云台指令：${dirText}` : '云台指令发送失败', ok ? 'success' : 'error')
    }
  }

  const handlePTZStop = () => {
    if (!mqttConnected) return
    const ok = sendPTZ(0, 0)
    addControlLog({
      id: `log_${Date.now()}`,
      type: '云台摇杆控制',
      detail: '云台停止转动',
      timestamp: Date.now(),
      success: ok,
    })
  }

  const sendTask = (taskType: string) => {
    if (!mqttConnected) return false
    return mqttService.publish(TOPICS.CMD_TASK, {
      cmdType: "task", action: "start", taskName: taskType,
    })
  }

  const handleAction = (action: string) => {
    if (!mqttConnected) {
      addToast('设备离线，指令发送失败', 'error')
      return
    }
    switch (action) {
      case 'start_patrol': sendStateCommand(1); addToast('正在启动自动巡逻', 'success'); break
      // ========== 修复2：移除字符串参数，仅传状态码 ==========
      case 'pause_patrol': sendStateCommand(4); addToast('已暂停巡逻，可手动控制', 'success'); break
      case 'cancel_patrol': sendStateCommand(4); addToast('已取消巡逻', 'info'); break
      case 'exit_manual': sendStateCommand(5); addToast('退出手动模式', 'info'); break
      case 'return_home': sendStateCommand(6); addToast('正在返航回起点', 'info'); break
      case 'start_charge': sendStateCommand(7); addToast('正在返回充电', 'info'); break
    }
  }

  const renderStateActions = () => {
    switch (robotState) {
      case 0:
        return (
          <div className="flex flex-col gap-2.5 w-24">
            <Button variant="default" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" onClick={() => handleAction('start_patrol')}>
              <Play className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold">开始巡逻</span>
            </Button>
            <Button variant="default" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" onClick={() => handleAction('return_home')}>
              <Home className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold">返航</span>
            </Button>
            <Button variant="default" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" onClick={() => handleAction('start_charge')}>
              <BatteryChargingIcon className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold">充电</span>
            </Button>
          </div>
        )
      case 1:
        return (
          <div className="flex flex-col gap-2.5 w-24">
            <Button variant="secondary" className="flex-col gap-1.5 h-auto py-3 rounded-2xl border-warning/30 bg-warning/10" onClick={() => handleAction('pause_patrol')}>
              <Pause className="h-6 w-6 text-warning" />
              <span className="text-xs font-semibold text-warning">暂停</span>
            </Button>
            <Button variant="secondary" className="flex-col gap-1.5 h-auto py-3 rounded-2xl border-destructive/30 bg-destructive/10" onClick={() => handleAction('cancel_patrol')}>
              <XCircle className="h-6 w-6 text-destructive" />
              <span className="text-xs font-semibold text-destructive">取消</span>
            </Button>
            <Button variant="secondary" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" onClick={() => handleAction('return_home')}>
              <Home className="h-6 w-6 text-foreground" />
              <span className="text-xs font-semibold">返航</span>
            </Button>
          </div>
        )
      case 4:
      case 5:
        return (
          <div className="flex flex-col gap-2.5 w-24">
            <Button variant="default" className="flex-col gap-1.5 h-auto py-3 rounded-2xl bg-warning hover:bg-warning/90" onClick={() => handleAction('exit_manual')}>
              <LogOut className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold">退出</span>
            </Button>
            <Button variant="secondary" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" onClick={() => handleAction('return_home')}>
              <Home className="h-6 w-6 text-foreground" />
              <span className="text-xs font-semibold">返航</span>
            </Button>
            <Button variant="secondary" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" onClick={() => handleAction('start_charge')}>
              <BatteryChargingIcon className="h-6 w-6 text-foreground" />
              <span className="text-xs font-semibold">充电</span>
            </Button>
          </div>
        )
      case 6:
      case 7:
        return (
          <div className="flex flex-col gap-2.5 w-24">
            <Button variant="secondary" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" disabled>
              <RotateCcw className="h-6 w-6 text-muted-foreground animate-spin" />
              <span className="text-xs font-semibold text-muted-foreground">{robotState === 6 ? '返航中...' : '充电中...'}</span>
            </Button>
          </div>
        )
      case 8:
        return (
          <div className="flex flex-col gap-2.5 w-24">
            <Button variant="destructive" className="flex-col gap-1.5 h-auto py-3 rounded-2xl" disabled>
              <AlertTriangle className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold">报警中</span>
            </Button>
          </div>
        )
      default:
        return null
    }
  }

  const BatteryIcon = (status.battery ?? 0) > 60 ? BatteryFull
    : (status.battery ?? 0) > 20 ? BatteryMedium : BatteryLow
  const batteryColor = (status.battery ?? 0) > 60 ? 'text-success'
    : (status.battery ?? 0) > 20 ? 'text-warning' : 'text-destructive'
  const signalDisplay = !mqttConnected ? '断开' : (status.signal || '未知')
  const signalColorClass = !mqttConnected ? 'text-muted-foreground' : 'text-success'

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="touch-target flex items-center justify-center">
            <ChevronLeft className="h-6 w-6 text-foreground" />
          </button>
          <h1 className="text-lg font-bold text-foreground flex-1">巡逻机器人控制</h1>
          <div className={cn('flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full',
            mqttConnected ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
            {mqttConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {mqttConnected ? '已连接' : '离线'}
          </div>
        </div>
        <div className="px-4 pb-3">
          <div className={cn('flex items-center justify-between px-3 py-2 rounded-xl', STATE_BG_COLORS[robotState])}>
            <span className="text-xs text-muted-foreground">当前状态</span>
            <span className={cn('text-sm font-bold', STATE_COLORS[robotState])}>
              {STATE_LABELS[robotState]}
              {robotState === 4 && (<span className="ml-1.5 text-xs text-muted-foreground font-normal">超时 {settings.manualTimeout}秒</span>)}
            </span>
          </div>
        </div>
      </header>

      {/* 视频播放区域 HLS + hls.js 方案 */}
      <section className="px-4 mt-2 relative">
        <div key={videoRefreshKey} className="w-full aspect-video bg-black/20 rounded-xl overflow-hidden">
          {videoError ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground gap-2">
              <AlertTriangle className="w-10 h-10" />
              <span>视频加载失败</span>
              <button onClick={refreshVideoStream} className="text-xs text-primary hover:underline">
                点击重试
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              muted
              playsInline
              controls
              className="w-full h-full object-contain"
            />
          )}
        </div>

        <button
          onClick={refreshVideoStream}
          disabled={isRefreshing}
          className={cn(
            "absolute top-4 right-4 p-2 rounded-full backdrop-blur-sm transition-all",
            "bg-black/60 hover:bg-black/80 text-white",
            isRefreshing && "opacity-60 cursor-not-allowed"
          )}
          title="刷新视频流"
        >
          <RefreshCw className={cn("w-5 h-5", isRefreshing && "animate-spin")} />
        </button>
      </section>

      {/* 摇杆区域 */}
      <section className="px-4 mt-5">
        <div className="flex gap-3 items-start">
          {renderStateActions()}
          <div className="flex-1 flex flex-col justify-center items-center gap-6">
            <div className="text-center">
              <p className="text-xs text-muted-foreground mb-2">底盘移动控制</p>
              <JoystickControl
                disabled={!mqttConnected || (robotState !== 0 && robotState !== 1 && robotState !== 4)}
                onMove={handleChassisJoystick}
                onStop={handleChassisStop}
              />
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground mb-2">摄像头云台控制</p>
              <JoystickControl
                disabled={!mqttConnected}
                onMove={handlePTZJoystick}
                onStop={handlePTZStop}
              />
            </div>
          </div>
          <div className="w-24 flex flex-col items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-card border-2 border-border flex items-center justify-center relative">
              <div className={cn('absolute inset-0 rounded-full border-4 border-transparent',
                mqttConnected && status.online ? 'border-t-primary animate-spin' : '')}
                style={{ animationDuration: '3s' }}
              />
              <div className="text-center">
                <div className={cn('text-lg font-bold', batteryColor)}>{status.battery ?? '--'}%</div>
              </div>
            </div>
            <div className="flex flex-col items-center gap-2 w-full">
              <div className="flex items-center gap-1">
                <BatteryIcon className={cn('h-4 w-4', batteryColor)} />
                <span className="text-xs text-muted-foreground">电量</span>
              </div>
              <div className="flex items-center gap-1">
                <Signal className={cn('h-4 w-4', signalColorClass)} />
                <span className="text-xs text-muted-foreground">{signalDisplay}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 新建任务弹窗 */}
      {showNewTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm p-6">
          <div className="bg-card rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-foreground mb-4">新建路线任务</h3>
            <input
              type="text"
              value={newTaskName}
              onChange={(e) => setNewTaskName(e.target.value)}
              placeholder="输入路线名称..."
              className="w-full px-4 py-3 rounded-xl bg-secondary text-foreground placeholder:text-muted-foreground outline-none"
              autoFocus
            />
            <div className="flex gap-3 mt-4">
              <Button variant="secondary" className="flex-1" onClick={() => setShowNewTask(false)}>取消</Button>
              <Button className="flex-1" onClick={() => {
                if (!mqttConnected) {
                  addToast('设备离线，指令发送失败', 'error')
                  return
                }
                if (!newTaskName.trim()) return
                const ok = sendTask(newTaskName)
                addToast(ok ? `路线：${newTaskName} 已启动` : '发送失败', ok ? 'success' : 'error')
                setNewTaskName('')
                setShowNewTask(false)
              }}>确认下发</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** 充电图标组件 */
function BatteryChargingIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 7h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2" />
      <path d="M6 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h1" />
      <path d="M11 7l-3 5h4l-3 5" />
      <line x1="22" x2="22" y1="11" y2="13" />
    </svg>
  )
}