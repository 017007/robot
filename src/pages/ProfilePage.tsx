import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, ArrowLeft, Camera } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { getCurrentUser } from '@/services/auth.service'
import type { AuthUser } from '@/services/auth.service'

export function ProfilePage() {
  const navigate = useNavigate()
  const [user, setUser] = useState<AuthUser | null>(null)
  // 头像状态
  const [avatar, setAvatar] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await getCurrentUser()
      setUser(currentUser)
      // 加载用户已有的头像
      if ((currentUser as any)?.avatar) {
        setAvatar((currentUser as any).avatar)
      }
    }
    loadUser()
  }, [])

  // 点击头像按钮触发文件选择
  const handleAvatarClick = () => {
    fileInputRef.current?.click()
  }

  // 处理文件选择
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // 限制文件类型和大小
    if (!file.type.startsWith('image/')) {
      alert('请选择图片文件！')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('图片大小不能超过2MB！')
      return
    }

    // 预览图片
    const reader = new FileReader()
    reader.onload = (event) => {
      setAvatar(event.target?.result as string)
      // 这里后续可以加上传到后端的逻辑
      alert('头像预览成功！（后端保存功能待开发）')
    }
    reader.readAsDataURL(file)
  }

  const profileItems = [
    { label: '账号', value: user?.username || '未登录' },
    { label: '邮箱', value: (user as any)?.email || '未绑定' },
  ]

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* 隐藏的文件选择器 */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />

      {/* 顶部导航 */}
      <header className="safe-top px-5 pt-4 pb-2 flex items-center gap-3">
        <button 
          onClick={() => navigate(-1)} 
          className="p-1.5 hover:bg-accent rounded-lg transition-colors"
        >
          <ArrowLeft className="h-6 w-6 text-foreground" />
        </button>
        <h1 className="text-elder-2xl font-bold text-foreground">个人信息</h1>
      </header>

      {/* 头像区域（带上传功能） */}
      <div className="px-5 mt-4 mb-6">
        <Card className="p-6 flex flex-col items-center text-center">
          <div className="relative cursor-pointer" onClick={handleAvatarClick}>
            <div className="w-24 h-24 rounded-full bg-accent flex items-center justify-center overflow-hidden">
              {avatar ? (
                < img 
                  src={avatar} 
                  alt="avatar" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-4xl text-accent-foreground">
                  {user?.username?.charAt(0).toUpperCase() || '?'}
                </div>
              )}
            </div>
            {/* 相机图标按钮 */}
            <div className="absolute bottom-0 right-0 bg-primary text-white p-2 rounded-full shadow-lg">
              <Camera className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <h2 className="text-elder-lg font-bold">{user?.username || '未登录'}</h2>
            <p className="text-xs text-muted-foreground mt-1">账号信息已同步</p >
          </div>
        </Card>
      </div>

      {/* 信息列表 */}
      <div className="px-5">
        <Card className="overflow-hidden divide-y divide-border">
          {profileItems.map((item, index) => (
            <div
              key={index}
              className="w-full flex items-center justify-between p-4 hover:bg-accent/50 transition-smooth"
            >
              <div className="text-elder-sm font-medium text-foreground">{item.label}</div>
              <div className="flex items-center gap-2">
                <span className="text-elder-sm text-muted-foreground">{item.value}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          ))}
        </Card>
        <p className="text-xs text-muted-foreground text-center mt-6">
          点击条目可修改信息（功能开发中）
        </p >
      </div>
    </div>
  )
}