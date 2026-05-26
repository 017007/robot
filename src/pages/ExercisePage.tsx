import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  ChevronLeft, 
  Navigation, 
  Plus, 
  Clock 
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useRobotStore } from '@/store/robot.store'
import { useToastStore } from '@/store/toast.store'
import { cn } from '@/lib/utils'

export function ExercisePage() {
  const navigate = useNavigate()
  const { tasks, addTask } = useRobotStore()
  const addToast = useToastStore((s) => s.addToast)

  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    name: '',
    time: '08:00',
  })


  const handleAdd = () => {
    if (!form.name.trim()) {
      addToast('请输入巡逻任务名称', 'warning')
      return
    }

    addTask({
      id: `task_${Date.now()}`,
      type: 'custom',
      name: `${form.name} · ${form.time}`,
      status: 'running',
      createdAt: Date.now(),
    })

    addToast('巡逻任务已添加', 'success')
    setForm({ name: '', time: '08:00' })
    setShowAdd(false)
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="touch-target flex items-center justify-center">
            <ChevronLeft className="h-6 w-6 text-foreground" />
          </button>
          <h1 className="text-lg font-bold text-foreground flex-1">巡逻任务管理</h1>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4 mr-1" />添加
          </Button>
        </div>
      </header>

      <div className="px-4 mt-4 space-y-3">
        {tasks.length === 0 ? (
          <div className="text-center py-12">
            <Navigation className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">暂无巡逻任务</p>
          </div>
        ) : (
          tasks.map((task) => (
            <Card key={task.id} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-accent flex items-center justify-center">
                  <Navigation className="h-6 w-6 text-accent-foreground" />
                </div>
                <div className="flex-1">
                  <p className="text-base font-bold text-foreground">{task.name}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {task.createdAt ? new Date(task.createdAt).toLocaleString() : '定时任务'}
                    </span>
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-xs font-medium',
                      task.status === 'running' ? 'bg-primary/10 text-primary' :
                      task.status === 'completed' ? 'bg-success/10 text-success' : 
                      'bg-destructive/10 text-destructive'
                    )}>
                      {task.status === 'running' ? '执行中' : 
                       task.status === 'completed' ? '已完成' : '失败'}
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm p-6">
          <div className="bg-card rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-lg font-bold text-foreground mb-4">添加巡逻任务</h3>
            <div className="space-y-3">
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="输入巡逻任务名称（如：A区巡逻）"
                className="w-full px-4 py-3 rounded-xl bg-secondary outline-none"
              />
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-secondary outline-none"
              />
            </div>
            <div className="flex gap-3 mt-4">
              <Button variant="secondary" className="flex-1" onClick={() => setShowAdd(false)}>取消</Button>
              <Button className="flex-1" onClick={handleAdd}>确认添加</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}