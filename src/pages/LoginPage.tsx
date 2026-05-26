import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Bot } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToastStore } from '@/store/toast.store'
import { isSupabaseConfigured } from '@/config/supabase.config'
import { signUp, logIn, getAuthErrorMessage } from '@/services/auth.service'
import { cn } from '@/lib/utils'

export function LoginPage() {
  const navigate = useNavigate()
  const addToast = useToastStore((s) => s.addToast)
  const [isRegister, setIsRegister] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({ username: '', password: '', confirmPassword: '' })
  const [loading, setLoading] = useState(false)

  const configured = isSupabaseConfigured()

  const handleLogin = async () => {
    if (!form.username.trim() || !form.password) {
      addToast('请输入用户名和密码', 'warning')
      return
    }
    setLoading(true)
    try {
      await logIn(form.username.trim(), form.password)
      addToast('登录成功', 'success')
      navigate('/', { replace: true })
    } catch (error) {
      addToast(getAuthErrorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    if (!form.username.trim()) {
      addToast('请输入用户名', 'warning')
      return
    }
    if (form.password.length < 6) {
      addToast('密码至少6位', 'warning')
      return
    }
    if (form.password !== form.confirmPassword) {
      addToast('两次密码不一致', 'error')
      return
    }
    setLoading(true)
    try {
      await signUp(form.username.trim(), form.password)
      addToast('注册成功，已自动登录', 'success')
      navigate('/', { replace: true })
    } catch (error) {
      addToast(getAuthErrorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isRegister) handleRegister()
    else handleLogin()
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Logo */}
        <div className="w-24 h-24 rounded-3xl gradient-primary shadow-primary-glow flex items-center justify-center mb-6 animate-float">
          <Bot className="h-12 w-12 text-primary-foreground" />
        </div>
        <h1 className="text-elder-2xl font-bold text-foreground mb-1">智能巡护</h1>
        <p className="text-elder-sm text-muted-foreground mb-8">巡逻机器人智能控制系统</p>

        {/* Supabase 未配置提示 */}
        {!configured && (
          <div className="w-full max-w-sm mb-4 p-3 rounded-xl bg-warning/10 border border-warning/30 text-xs text-warning">
            Supabase 尚未配置，请在 <code className="font-mono bg-warning/10 px-1 rounded">supabase.config.ts</code> 中填入 Project URL 和 anon key
          </div>
        )}

        {/* 登录/注册切换标签 */}
        <div className="flex w-full max-w-sm mb-6 bg-secondary rounded-xl p-1">
          <button
            type="button"
            onClick={() => setIsRegister(false)}
            className={cn(
              'flex-1 py-2.5 rounded-lg text-elder-sm font-semibold transition-smooth',
              !isRegister
                ? 'bg-card card-shadow text-foreground'
                : 'text-muted-foreground'
            )}
          >
            登录
          </button>
          <button
            type="button"
            onClick={() => setIsRegister(true)}
            className={cn(
              'flex-1 py-2.5 rounded-lg text-elder-sm font-semibold transition-smooth',
              isRegister
                ? 'bg-card card-shadow text-foreground'
                : 'text-muted-foreground'
            )}
          >
            注册
          </button>
        </div>

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block px-1">
              用户名
            </label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="请输入用户名"
              className="w-full px-5 py-4 rounded-2xl bg-card card-shadow text-foreground text-elder-base placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30 border border-border"
              autoComplete="username"
            />
          </div>
          <div className="relative">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block px-1">
              密码
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={isRegister ? '请设置密码（至少6位）' : '请输入密码'}
              className="w-full px-5 py-4 rounded-2xl bg-card card-shadow text-foreground text-elder-base placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30 border border-border pr-12"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 bottom-4 text-muted-foreground"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {isRegister && (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block px-1">
                确认密码
              </label>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="请再次输入密码"
                className="w-full px-5 py-4 rounded-2xl bg-card card-shadow text-foreground text-elder-base placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/30 border border-border"
                autoComplete="new-password"
              />
            </div>
          )}
          <Button
            type="submit"
            size="xl"
            className="w-full text-elder-lg"
            disabled={loading || !configured}
          >
            {loading ? '请稍候...' : isRegister ? '注册' : '登录'}
          </Button>
        </form>

        {!isRegister && (
          <p className="text-xs text-muted-foreground mt-6 text-center px-4">
            没有账号？点击上方「注册」创建新账号
          </p>
        )}
      </div>
    </div>
  )
}
