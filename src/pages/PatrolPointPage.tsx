import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Navigation, MapPin, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useRobotStore } from '@/store/robot.store'
import { useToastStore } from '@/store/toast.store'
import { cn } from '@/lib/utils'

export function PatrolPointPage() {
  const navigate = useNavigate()
  const { tasks, addTask } = useRobotStore()
  const addToast = useToastStore((s) => s.addToast)
  const [points, setPoints] = useState([
    { id: '1', name: '入口大门', status: 'normal' },
    { id: '2', name: '走廊中段', status: 'normal' },
    { id: '3', name: '监控室', status: 'normal' },
  ])
  const [showAdd, setShowAdd] = useState(false)
  const [newPoint, setNewPoint] = useState('')

  const handleAdd = () => {
    if (!newPoint) return
    setPoints([...points, { id: Date.now().toString(), name: newPoint, status: 'normal' }])
    addToast('已添加巡逻点', 'success')
    setNewPoint('')
    setShowAdd(false)
  }

  const handleDelete = (id: string) => {
    setPoints(points.filter(p => p.id !== id))
    addToast('已删除巡逻点', 'info')
  }

  const handleStartPatrol = () => {
    addTask({
      id: `task_${Date.now()}`,
      type: 'custom',
      name: `按巡逻点巡检（${points.length}个点）`,
      status: 'running',
      createdAt: Date.now(),
    })
    addToast('已启动巡逻点巡检任务', 'success')
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="touch-target">
            <ChevronLeft className="h-6 w-6 text-foreground" />
          </button>
          <h1 className="text-lg font-bold text-foreground flex-1">巡逻点管理</h1>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4 mr-1" />添加
          </Button>
        </div>
      </header>

      <div className="px-4 mt-4">
        <Button 
          className="w-full mb-4" 
          onClick={handleStartPatrol}
        >
          <Navigation className="h-4 w-4 mr-2" />
          开始按巡逻点巡检
        </Button>

        <div className="space-y-3">
          {points.map((point) => (
            <Card key={point.id} className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-medium">{point.name}</p>
                    <p className="text-xs text-muted-foreground">巡逻点</p>
                  </div>
                </div>
                <button 
                  onClick={() => handleDelete(point.id)} 
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-6">
          <div className="bg-card rounded-2xl p-5 w-full max-w-sm">
            <h3 className="text-lg font-bold mb-3">添加巡逻点</h3>
            <input
              type="text"
              value={newPoint}
              onChange={(e) => setNewPoint(e.target.value)}
              placeholder="输入巡逻点名称"
              className="w-full px-4 py-3 rounded-lg bg-secondary mb-4 outline-none"
            />
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setShowAdd(false)}>取消</Button>
              <Button className="flex-1" onClick={handleAdd}>添加</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}