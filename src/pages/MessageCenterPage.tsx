import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Bell, Check, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useRobotStore } from '@/store/robot.store'
import { useToastStore } from '@/store/toast.store'
import { cn } from '@/lib/utils'

// 消息类型定义
export interface SystemMessage {
  id: string
  type: 'info' | 'success' | 'warning'
  title: string
  content: string
  timestamp: number
  read: boolean
}

export function MessageCenterPage() {
  const navigate = useNavigate()
  const { messages, setUnreadMessages, clearMessages, updateAllMsgRead } = useRobotStore()
  const addToast = useToastStore((s) => s.addToast)

  // 单条消息点击标为已读
  const markSingleRead = (msgId: string) => {
    const newList = messages.map(item => 
      item.id === msgId ? { ...item, read: true } : item
    )
    useRobotStore.setState({ messages: newList })
    // 重新计算真实未读数
    const realUnread = newList.filter(m => !m.read).length
    setUnreadMessages(realUnread)
    addToast('已设为已读', 'success')
  }

  // 全部标记已读（同步清空未读数）
  const handleMarkAllRead = () => {
    updateAllMsgRead()
    setUnreadMessages(0)
    addToast('已全部标记为已读', 'success')
  }

  // 清空所有消息（直接清零红点）
  const handleClearAll = () => {
    clearMessages()
    setUnreadMessages(0)
    addToast('已清空所有消息', 'info')
  }

  // 消息类型颜色
  const getMessageColor = (type: string) => {
    switch (type) {
      case 'success': return 'text-success'
      case 'warning': return 'text-warning'
      default: return 'text-primary'
    }
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="touch-target">
              <ChevronLeft className="h-6 w-6 text-foreground" />
            </button>
            <h1 className="text-lg font-bold text-foreground">消息中心</h1>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={handleMarkAllRead}>
              <Check className="h-4 w-4 mr-1" />全部已读
            </Button>
            <Button size="sm" variant="destructive" onClick={handleClearAll}>
              <Trash2 className="h-4 w-4 mr-1" />清空
            </Button>
          </div>
        </div>
      </header>

      <div className="px-4 mt-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Bell className="h-16 w-16 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">暂无消息</p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <Card 
                key={msg.id} 
                className={cn('p-4 cursor-pointer', !msg.read && 'border-primary/30 bg-primary/5')}
                onClick={() => markSingleRead(msg.id)}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className={cn('font-semibold text-sm', getMessageColor(msg.type))}>
                    {!msg.read && <span className="inline-block w-2 h-2 rounded-full bg-primary mr-2" />}
                    {msg.title}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{msg.content}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}