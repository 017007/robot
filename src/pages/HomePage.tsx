import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Video,
  Navigation,
  Map,
  AlertTriangle,
  BatteryFull,
  BatteryMedium,
  BatteryLow,
  ChevronRight,
  Wifi,
  WifiOff,
  Loader2,
  Bell,
  Signal,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { useRobotStore } from '@/store/robot.store'
import { cn } from '@/lib/utils'

// 顶部实时时间组件
function CurrentTime() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  const timeStr = time.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const dateStr = time.toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
  return (
    <div>
      <h1 className="text-xl font-bold text-foreground">{timeStr}</h1>
      <p className="text-xs text-muted-foreground">{dateStr}</p>
    </div>
  )
}

// 首页功能快捷入口
const featureCards = [
  { id: 'camera', label: '实时画面', icon: Video, color: 'from-primary to-primary/80', route: '/control' },
  { id: 'patrol', label: '巡逻任务', icon: Navigation, color: 'from-info to-info/80', route: '/patrol-point' },
  { id: 'map', label: '巡逻地图', icon: Map, color: 'from-warning to-warning/80', route: '/patrol-map' },
  { id: 'alarm', label: '异常报警', icon: AlertTriangle, color: 'from-destructive to-destructive/80', route: '/alarms' },
]

// 常用功能列表
const reminderItems = [
  { id: 'patrol-point', label: '巡逻点管理', desc: '设置巡检点位与路线', icon: Navigation, route: '/patrol-point' },
  { id: 'control', label: '远程控制', desc: '手动操控机器人移动', icon: Video, route: '/control' },
  { id: 'history', label: '巡逻记录', desc: '查看历史巡检数据', icon: Map, route: '/history' },
]

export function HomePage() {
  const navigate = useNavigate()
  const { 
    status, 
    mqttConnected, 
    unreadAlarms, 
    unreadMessages,
    robotState
  } = useRobotStore()
  const [isLoading, setIsLoading] = useState(false)

  // 电量图标+样式判断
  const BatteryIcon =
    (status.battery ?? 0) > 60
      ? BatteryFull
      : (status.battery ?? 0) > 20
      ? BatteryMedium
      : BatteryLow
  const batteryColor =
    (status.battery ?? 0) > 60
      ? 'text-primary'
      : (status.battery ?? 0) > 20
      ? 'text-warning'
      : 'text-destructive animate-pulse'

  // 网络信号文字+颜色
  const signalText =
    status.signal === 'strong' ? '强' : status.signal === 'medium' ? '中' : '弱'
  const signalColor =
    status.signal === 'strong'
      ? 'text-success'
      : status.signal === 'medium'
      ? 'text-warning'
      : 'text-destructive'

  // 机器人状态文字匹配
  const getRobotStatusText = () => {
    if (!status.online) return '设备离线'
    switch (robotState) {
      case 0:
        return '空闲待命，可手动操控'
      case 1:
        return '正在自动巡逻'
      case 4:
        return '手动控制模式'
      case 5:
        return '退出手动模式'
      case 6:
        return '正在返航起点'
      case 7:
        return '电量不足，充电中'
      case 8:
        return '设备异常报警'
      default:
        return '正常运行中'
    }
  }

  // 跳转控制页
  const handleControlClick = async () => {
    setIsLoading(true)
    await new Promise((resolve) => setTimeout(resolve, 300))
    setIsLoading(false)
    navigate('/control')
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* 顶部头部栏 */}
      <header className="safe-top px-5 pt-4 pb-6 bg-card/95 backdrop-blur-lg border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <CurrentTime />
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* MQTT连接状态 */}
          <div
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium',
              mqttConnected ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'
            )}
          >
            {mqttConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {mqttConnected ? '已连接' : '未连接'}
          </div>
          {/* 设备电量 */}
          <div
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium',
              batteryColor.includes('destructive') ? 'bg-destructive/10' : 'bg-primary/10',
              batteryColor
            )}
          >
            <BatteryIcon className="h-3.5 w-3.5" />
            {status.battery ?? '--'}%
            {(status.battery ?? 0) <= 20 && <span className="ml-1">低电量</span>}
          </div>
          {/* 信号强度 */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
            <Signal className={cn('h-3.5 w-3.5', signalColor)} />
            {signalText}
          </div>
          {/* 设备编号 */}
          <div className="px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
            {status.deviceId || 'PATROL-001'}
          </div>
        </div>
      </header>

      {/* 四大功能入口 */}
      <section className="px-5 mt-4">
        <div className="grid grid-cols-4 gap-3">
          {featureCards.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.route)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-card border hover:bg-accent/5 transition-all active:scale-95"
              >
                <div
                  className={cn(
                    'w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br relative',
                    item.color
                  )}
                >
                  <Icon className="h-6 w-6 text-white" />
                  {item.id === 'alarm' && unreadAlarms > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive text-white text-xs flex items-center justify-center font-bold">
                      {unreadAlarms > 9 ? '9+' : unreadAlarms}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-foreground text-center">{item.label}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* 常用功能+消息中心 */}
      <section className="px-5 mt-5">
        <div className="flex gap-3">
          <div className="flex-1 flex flex-col gap-2.5">
            {reminderItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.route)}
                  className="flex items-center gap-3 p-3.5 rounded-2xl bg-card border hover:bg-accent/5 transition-all active:scale-[0.98] text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shrink-0">
                    <Icon className="h-5 w-5 text-accent-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{item.label}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.desc}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                </button>
              )
            })}
          </div>

          {/* 消息中心 */}
          <button
            onClick={() => navigate('/messages')}
            className="w-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-card border hover:bg-accent/5 transition-all active:scale-95"
          >
            <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center relative">
              <Bell className="h-6 w-6 text-secondary-foreground" />
              {unreadMessages > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive text-white text-xs flex items-center justify-center font-bold">
                  {unreadMessages > 9 ? '9+' : unreadMessages}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-muted-foreground">消息中心</span>
          </button>
        </div>
      </section>

      {/* 机器人状态总卡片 */}
      <section className="px-5 mt-5">
        <Card
          className={cn(
            'overflow-hidden border transition-all',
            !status.online && 'border-destructive shadow-destructive/20',
            robotState === 8 && 'border-destructive shadow-destructive/20'
          )}
        >
          <div className="p-4 flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border bg-accent/10 flex items-center justify-center">
              <Navigation className="w-8 h-8 text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-base font-bold text-foreground">智能巡逻机器人</h3>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full text-xs font-medium',
                    status.online ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
                  )}
                >
                  {status.online ? '在线' : '离线'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">当前状态：{getRobotStatusText()}</p>
            </div>
            <button
              onClick={handleControlClick}
              disabled={isLoading || !status.online || robotState === 7 || robotState === 8}
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center gap-2"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isLoading ? '加载中' : '前往控制'}
            </button>
          </div>
        </Card>
      </section>
    </div>
  )
}