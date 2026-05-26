import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Mic, MicOff, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToastStore } from '@/store/toast.store'
import { cn } from '@/lib/utils'

interface ChatMessage {
  id: string
  role: 'user' | 'robot'
  text: string
  time: string
}

export function VoiceChatPage() {
  const navigate = useNavigate()
  const addToast = useToastStore((s) => s.addToast)
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: '1', role: 'robot', text: '您好！我是巡逻机器人助手，有什么可以帮您的吗？', time: '14:30' },
  ])
  const [input, setInput] = useState('')
  const [isRecording, setIsRecording] = useState(false)

  const sendMessage = () => {
    if (!input.trim()) return
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      text: input,
      time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')

    // 模拟机器人回复
    setTimeout(() => {
      const reply: ChatMessage = {
        id: `msg_${Date.now()}`,
        role: 'robot',
        text: getAutoReply(input),
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages((prev) => [...prev, reply])
    }, 1000)
  }

  const toggleRecording = () => {
    setIsRecording(!isRecording)
    if (!isRecording) {
      addToast('语音控制功能需要对接实际语音服务', 'info')
      setTimeout(() => setIsRecording(false), 2000)
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="touch-target flex items-center justify-center">
            <ChevronLeft className="h-6 w-6 text-foreground" />
          </button>
          <h1 className="text-elder-lg font-bold text-foreground flex-1">机器人语音控制</h1>
        </div>
      </header>

      {/* 消息区域 */}
      <div className="flex-1 px-4 py-4 space-y-4 overflow-y-auto scrollbar-hide">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}
          >
            <div className={cn(
              'max-w-[80%] px-4 py-3 rounded-2xl',
              msg.role === 'user'
                ? 'gradient-primary text-primary-foreground rounded-br-md'
                : 'bg-card card-shadow text-foreground rounded-bl-md'
            )}>
              <p className="text-elder-sm">{msg.text}</p>
              <p className={cn(
                'text-xs mt-1',
                msg.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
              )}>
                {msg.time}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 输入区域 */}
      <div className="border-t border-border bg-card px-4 py-3 safe-bottom">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleRecording}
            className={cn(
              'w-12 h-12 rounded-full flex items-center justify-center transition-smooth shrink-0',
              isRecording
                ? 'gradient-primary text-primary-foreground shadow-primary-glow animate-pulse'
                : 'bg-secondary text-secondary-foreground'
            )}
          >
            {isRecording ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="下达语音指令..."
            className="flex-1 px-4 py-3 rounded-xl bg-secondary text-foreground text-elder-base placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30"
          />
          <Button size="icon" onClick={sendMessage} disabled={!input.trim()}>
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// 👇 全部改成巡逻机器人智能回复
function getAutoReply(input: string): string {
  const lower = input.toLowerCase()
  if (lower.includes('巡逻') || lower.includes('开始')) 
    return '已为您启动自动巡逻任务，机器人正在按预设路线执行巡检。'
  if (lower.includes('返航') || lower.includes('回家') || lower.includes('充电')) 
    return '已下达返航指令，机器人正在返回充电座。'
  if (lower.includes('停止') || lower.includes('暂停')) 
    return '机器人已停止当前任务，进入待命状态。'
  if (lower.includes('电量') || lower.includes('状态')) 
    return '机器人当前状态良好，电量85%，信号强度：强，正在待命中。'
  if (lower.includes('前进') || lower.includes('后退') || lower.includes('左转') || lower.includes('右转')) 
    return '已执行手动控制指令，机器人正在移动中。'
  if (lower.includes('路线') || lower.includes('任务')) 
    return '当前已配置3条巡逻路线：全程巡检、A区巡逻、重点区域巡查。'
  return '收到指令。我可以帮您控制机器人：开始巡逻、返航充电、停止任务、查询状态等。'
}