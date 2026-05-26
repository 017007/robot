import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User,
  Smartphone,
  Wifi,
  Info,
  ChevronRight,
  LogOut,
  Bell,
  Shield,
  Palette,
  Link2,
  Link2Off,
  Sun,
  Moon,
  Eye,
  Timer,
  BatteryCharging,
  Clock,
  Zap,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useRobotStore } from '@/store/robot.store'
import { useToastStore } from '@/store/toast.store'
import { DEVICE_CONFIG, MQTT_CONFIG } from '@/config/mqtt.config'
import { mqttService } from '@/services/mqtt.service'
import { getCurrentUser, logOut } from '@/services/auth.service'
import type { AuthUser } from '@/services/auth.service'
import { cn } from '@/lib/utils'
import { useThemeStore } from '@/store/theme.store'

type ThemeMode = 'light' | 'dark' | 'eye-care'

interface SettingGroup {
  title: string
  items: {
    id: string
    label: string
    desc?: string
    icon: React.ElementType
    action?: () => void
    route?: string
    badge?: string
    destructive?: boolean
  }[]
}

export function SettingsPage() {
  const navigate = useNavigate()
  const { mqttConnected, mqttConnecting, status, settings, updateSettings, loadSettings } = useRobotStore()
  const addToast = useToastStore((s) => s.addToast)

  const { mode, setMode, initTheme } = useThemeStore()
  const [showMqttConfig, setShowMqttConfig] = useState(false)
  const [showDeviceInfo, setShowDeviceInfo] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const [showThemePopup, setShowThemePopup] = useState(false)
  const [showRobotSettings, setShowRobotSettings] = useState(false)

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    getCurrentUser().then(setCurrentUser)
    initTheme()
    loadSettings()
  }, [initTheme, loadSettings])

  const handleConnect = () => {
    if (mqttConnected) {
      mqttService.disconnect()
      addToast('已断开 MQTT 连接', 'info')
    } else {
      mqttService.connect()
      addToast('正在连接 MQTT...', 'info')
    }
  }

  const themeList: {
    key: ThemeMode
    label: string
    icon: React.ElementType
    desc: string
  }[] = [
    { key: 'light', label: '日间模式', icon: Sun, desc: '默认浅色清爽风格' },
    { key: 'dark', label: '夜间模式', icon: Moon, desc: '深色低亮度护眼' },
    { key: 'eye-care', label: '护眼模式', icon: Eye, desc: '暖色调减少蓝光' },
  ]

  const settingGroups: SettingGroup[] = [
    {
      title: '账户',
      items: [
        {
          id: 'profile',
          label: '个人信息',
          desc: currentUser ? `当前账号: ${currentUser.username}` : '未登录',
          icon: User,
          route: '/profile',
        },
        {
          id: 'notifications',
          label: '通知设置',
          desc: '管理消息推送偏好',
          icon: Bell,
          action: () => addToast('通知设置功能开发中', 'info'),
        },
        {
          id: 'security',
          label: '安全设置',
          desc: '密码和账户安全',
          icon: Shield,
          action: () => addToast('安全设置功能开发中', 'info'),
        },
      ],
    },
    {
      title: '机器人',
      items: [
        {
          id: 'robot-behavior',
          label: '行为设置',
          desc: `巡逻间隔 ${settings.patrolInterval > 0 ? settings.patrolInterval + '分钟' : '未开启'} · 充电 ${settings.chargingTime}`,
          icon: Timer,
          action: () => setShowRobotSettings(true),
        },
        {
          id: 'device',
          label: '设备管理',
          desc: `当前设备: ${DEVICE_CONFIG.deviceId}`,
          icon: Smartphone,
          action: () => setShowDeviceInfo(true),
          badge: status.online ? '在线' : '离线',
        },
        {
          id: 'mqtt',
          label: '连接配置',
          desc: mqttConnected ? '已连接到云端' : '未连接',
          icon: Wifi,
          action: () => setShowMqttConfig(true),
          badge: mqttConnected ? '已连接' : mqttConnecting ? '连接中' : '离线',
        },
      ],
    },
    {
      title: '其他',
      items: [
        {
          id: 'theme',
          label: '外观设置',
          desc: '主题和显示偏好',
          icon: Palette,
          action: () => setShowThemePopup(true),
        },
        {
          id: 'about',
          label: '关于APP',
          desc: '智能巡护 v1.0.0',
          icon: Info,
          action: () => setShowAbout(true),
        },
        {
          id: 'logout',
          label: '退出登录',
          icon: LogOut,
          destructive: true,
          action: async () => {
            mqttService.disconnect()
            await logOut()
            addToast('已退出登录', 'info')
            navigate('/login', { replace: true })
          },
        },
      ],
    },
  ]

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="safe-top px-5 pt-4 pb-2">
        <h1 className="text-elder-2xl font-bold text-foreground">设置</h1>
      </header>

      <div className="px-5 space-y-5 mt-2">
        {settingGroups.map((group) => (
          <div key={group.title}>
            <h2 className="text-elder-sm font-semibold text-muted-foreground mb-2 px-1">
              {group.title}
            </h2>
            <Card className="overflow-hidden divide-y divide-border">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.route) navigate(item.route)
                      else item.action?.()
                    }}
                    className={cn(
                      'w-full flex items-center gap-3.5 p-4 text-left transition-smooth hover:bg-accent/50 active:bg-accent touch-target',
                      item.destructive && 'text-destructive'
                    )}
                  >
                    <div className={cn(
                      'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                      item.destructive ? 'bg-destructive/10' : 'bg-accent'
                    )}>
                      <Icon className={cn(
                        'h-5 w-5',
                        item.destructive ? 'text-destructive' : 'text-accent-foreground'
                      )} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        'text-elder-sm font-semibold',
                        item.destructive ? 'text-destructive' : 'text-foreground'
                      )}>
                        {item.label}
                      </p>
                      {item.desc && (
                        <p className="text-xs text-muted-foreground truncate">{item.desc}</p>
                      )}
                    </div>
                    {item.badge && (
                      <span className={cn(
                        'text-xs font-medium px-2 py-0.5 rounded-full',
                        item.badge === '在线' || item.badge === '已连接'
                          ? 'bg-success/10 text-success'
                          : item.badge === '连接中'
                          ? 'bg-warning/10 text-warning'
                          : 'bg-muted text-muted-foreground'
                      )}>
                        {item.badge}
                      </span>
                    )}
                    {!item.destructive && (
                      <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                    )}
                  </button>
                )
              })}
            </Card>
          </div>
        ))}
      </div>

      {/* 外观主题弹窗 */}
      {showThemePopup && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm">
          <div className="bg-card rounded-t-3xl card-shadow p-6 w-full max-w-lg animate-slide-up safe-bottom">
            <div className="w-10 h-1 rounded-full bg-border mx-auto mb-4" />
            <h3 className="text-elder-lg font-bold text-foreground mb-4">外观设置</h3>
            <div className="space-y-2">
              {themeList.map((item) => {
                const Icon = item.icon
                const active = mode === item.key
                return (
                  <button
                    key={item.key}
                    onClick={() => setMode(item.key)}
                    className={cn(
                      'w-full flex items-center gap-4 p-4 rounded-xl border transition-all',
                      active
                        ? 'border-accent bg-accent/5'
                        : 'border-border bg-transparent'
                    )}
                  >
                    <div className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center',
                      active ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 text-left">
                      <p className="text-elder-sm font-semibold text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    {active && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent">
                        已选择
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <Button variant="secondary" className="w-full mt-5" onClick={() => setShowThemePopup(false)}>
              关闭
            </Button>
          </div>
        </div>
      )}

      {/* 机器人行为设置弹窗 */}
      {showRobotSettings && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm">
          <div className="bg-card rounded-t-3xl card-shadow p-6 w-full max-w-lg animate-slide-up safe-bottom max-h-[85vh] overflow-y-auto">
            <div className="w-10 h-1 rounded-full bg-border mx-auto mb-4" />
            <h3 className="text-elder-lg font-bold text-foreground mb-4">机器人行为设置</h3>

            <div className="space-y-5">
              {/* 巡逻间隔 */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Timer className="w-4 h-4 text-primary" />
                  <label className="text-elder-sm font-semibold text-foreground">自动巡逻间隔</label>
                </div>
                <p className="text-xs text-muted-foreground mb-2">设置自动巡逻的间隔时间，0 表示不自动巡逻</p>
                <div className="flex gap-2">
                  {[0, 30, 60, 120, 180].map(val => (
                    <button
                      key={val}
                      onClick={() => updateSettings({ patrolInterval: val })}
                      className={cn(
                        'flex-1 py-2.5 rounded-xl text-sm font-medium transition-all border',
                        settings.patrolInterval === val
                          ? 'bg-primary text-white border-primary'
                          : 'bg-secondary text-muted-foreground border-border hover:bg-accent'
                      )}
                    >
                      {val === 0 ? '关闭' : `${val}分`}
                    </button>
                  ))}
                </div>
              </div>

              {/* 每日充电时间 */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-primary" />
                  <label className="text-elder-sm font-semibold text-foreground">每日定时充电</label>
                </div>
                <p className="text-xs text-muted-foreground mb-2">设置机器人每日自动充电的时间</p>
                <input
                  type="time"
                  value={settings.chargingTime}
                  onChange={(e) => updateSettings({ chargingTime: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-secondary text-foreground text-lg font-semibold outline-none border border-transparent focus:border-primary"
                />
              </div>

              {/* 低电量阈值 */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BatteryCharging className="w-4 h-4 text-primary" />
                  <label className="text-elder-sm font-semibold text-foreground">低电量充电阈值</label>
                </div>
                <p className="text-xs text-muted-foreground mb-2">电量低于此值时自动触发返回充电</p>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="10"
                    max="50"
                    step="5"
                    value={settings.batteryThreshold}
                    onChange={(e) => updateSettings({ batteryThreshold: Number(e.target.value) })}
                    className="flex-1 accent-primary"
                  />
                  <span className="text-lg font-bold text-foreground w-12 text-right">{settings.batteryThreshold}%</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>10%</span>
                  <span>50%</span>
                </div>
              </div>

              {/* 手动控制超时 */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-primary" />
                  <label className="text-elder-sm font-semibold text-foreground">手动控制超时</label>
                </div>
                <p className="text-xs text-muted-foreground mb-2">手动模式下无操作超过此时间将自动退出</p>
                <div className="flex gap-2">
                  {[
                    { label: '30秒', value: 30 },
                    { label: '1分钟', value: 60 },
                    { label: '2分钟', value: 120 },
                    { label: '5分钟', value: 300 },
                    { label: '10分钟', value: 600 },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => updateSettings({ manualTimeout: opt.value })}
                      className={cn(
                        'flex-1 py-2.5 rounded-xl text-xs font-medium transition-all border',
                        settings.manualTimeout === opt.value
                          ? 'bg-primary text-white border-primary'
                          : 'bg-secondary text-muted-foreground border-border hover:bg-accent'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Button variant="secondary" className="w-full mt-6" onClick={() => setShowRobotSettings(false)}>
              完成
            </Button>
          </div>
        </div>
      )}

      {/* MQTT 连接配置弹窗 */}
      {showMqttConfig && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm">
          <div className="bg-card rounded-t-3xl card-shadow p-6 w-full max-w-lg animate-slide-up safe-bottom">
            <div className="w-10 h-1 rounded-full bg-border mx-auto mb-4" />
            <h3 className="text-elder-lg font-bold text-foreground mb-4">MQTT 连接配置</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">Broker 地址</span>
                <span className="text-elder-sm text-muted-foreground">{MQTT_CONFIG.broker}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">端口</span>
                <span className="text-elder-sm text-muted-foreground">{MQTT_CONFIG.port}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">TLS 加密</span>
                <span className="text-elder-sm text-muted-foreground">
                  {MQTT_CONFIG.useTLS ? '已启用' : '未启用'}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">连接状态</span>
                <span className={cn(
                  'text-elder-sm font-medium',
                  mqttConnected ? 'text-success' : 'text-destructive'
                )}>
                  {mqttConnected ? '已连接' : mqttConnecting ? '连接中...' : '未连接'}
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3 px-1">
              如需修改连接配置，请编辑 src/config/mqtt.config.ts 文件
            </p>
            <div className="flex gap-3 mt-5">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setShowMqttConfig(false)}
              >
                关闭
              </Button>
              <Button
                className="flex-1"
                variant={mqttConnected ? 'destructive' : 'default'}
                onClick={handleConnect}
              >
                {mqttConnected ? (
                  <><Link2Off className="h-4 w-4 mr-2" />断开连接</>
                ) : (
                  <><Link2 className="h-4 w-4 mr-2" />连接</>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 设备信息弹窗 */}
      {showDeviceInfo && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm">
          <div className="bg-card rounded-t-3xl card-shadow p-6 w-full max-w-lg animate-slide-up safe-bottom">
            <div className="w-10 h-1 rounded-full bg-border mx-auto mb-4" />
            <h3 className="text-elder-lg font-bold text-foreground mb-4">设备信息</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">设备ID</span>
                <span className="text-elder-sm font-mono text-muted-foreground">{status.deviceId}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">在线状态</span>
                <span className={cn('text-elder-sm font-medium', status.online ? 'text-success' : 'text-destructive')}>
                  {status.online ? '在线' : '离线'}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">电量</span>
                <span className="text-elder-sm text-muted-foreground">{status.battery ?? '--'}%</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">NUC 状态</span>
                <span className={cn('text-elder-sm font-medium',
                  status.nucStatus === 'running' ? 'text-success' : 'text-destructive'
                )}>
                  {status.nucStatus === 'running' ? '运行中' : status.nucStatus === 'stopped' ? '已停止' : '异常'}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-secondary">
                <span className="text-elder-sm text-foreground">信号强度</span>
                <span className="text-elder-sm text-muted-foreground">
                  {status.signal === 'strong' ? '强' : status.signal === 'medium' ? '中' : '弱'}
                </span>
              </div>
            </div>
            <Button variant="secondary" className="w-full mt-5" onClick={() => setShowDeviceInfo(false)}>
              关闭
            </Button>
          </div>
        </div>
      )}

      {/* 关于弹窗 */}
      {showAbout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm p-6">
          <div className="bg-card rounded-2xl card-shadow p-6 w-full max-w-sm animate-slide-up text-center">
            <div className="w-20 h-20 rounded-2xl overflow-hidden mx-auto mb-4 card-shadow">
              <img src="/images/robot-hero.png" alt="智能巡护" className="w-full h-full object-cover" />
            </div>
            <h3 className="text-elder-xl font-bold text-foreground">智能巡护</h3>
            <p className="text-elder-sm text-muted-foreground mt-1">v1.0.0</p>
            <p className="text-xs text-muted-foreground mt-3">
              智能巡逻机器人控制系统<br />
              远程控制 | 自动巡逻 | 异常报警 | 实时监控
            </p>
            <Button variant="secondary" className="w-full mt-5" onClick={() => setShowAbout(false)}>
              关闭
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
