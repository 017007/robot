import { useLocation, useNavigate } from 'react-router-dom'
import { Home, Gamepad2, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { path: '/', label: '首页', icon: Home },
  { path: '/control', label: '任务', icon: Gamepad2 },
  { path: '/settings', label: '设置', icon: Settings },
]

export function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  // 不在登录/注册页面显示导航
  if (['/login', '/register'].includes(location.pathname)) {
    return null
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-lg border-t border-border safe-bottom">
      <div className="max-w-lg mx-auto flex items-center justify-around px-2 pt-2 pb-1">
        {navItems.map(({ path, label, icon: Icon }) => {
          const active = location.pathname === path
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={cn(
                'flex flex-col items-center gap-1 px-6 py-2 rounded-xl transition-smooth touch-target',
                active
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <div className="relative">
                {active && (
                  <div className="absolute -inset-2 rounded-xl bg-primary/10 animate-pulse-ring" />
                )}
                <Icon
                  className={cn(
                    'h-6 w-6 transition-smooth relative',
                    active && 'scale-110'
                  )}
                  strokeWidth={active ? 2.5 : 2}
                />
              </div>
              <span
                className={cn(
                  'text-xs font-medium transition-smooth',
                  active && 'font-bold'
                )}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}