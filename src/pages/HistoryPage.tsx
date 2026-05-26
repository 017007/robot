import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Clock, CheckCircle, XCircle, ArrowUpDown } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { useRobotStore } from '@/store/robot.store'
import { cn } from '@/lib/utils'

export function HistoryPage() {
  const navigate = useNavigate()
  const { controlLogs } = useRobotStore()

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="touch-target flex items-center justify-center">
            <ChevronLeft className="h-6 w-6 text-foreground" />
          </button>
          <h1 className="text-elder-lg font-bold text-foreground flex-1">历史记录</h1>
        </div>
      </header>

      <div className="px-4 mt-4 space-y-3">
        {controlLogs.length === 0 ? (
          <div className="text-center py-12">
            <ArrowUpDown className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-elder-base text-muted-foreground">暂无操作记录</p>
            <p className="text-xs text-muted-foreground mt-1">控制机器人后，操作记录将显示在这里</p>
          </div>
        ) : (
          controlLogs.map((log) => (
            <Card key={log.id} className="p-4">
              <div className="flex items-center gap-3">
                <div className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center',
                  log.success ? 'bg-success/10' : 'bg-destructive/10'
                )}>
                  {log.success ? (
                    <CheckCircle className="h-5 w-5 text-success" />
                  ) : (
                    <XCircle className="h-5 w-5 text-destructive" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-elder-sm font-semibold text-foreground">{log.type}</p>
                  <p className="text-xs text-muted-foreground">{log.detail}</p>
                </div>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {new Date(log.timestamp).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}