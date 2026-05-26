/**
 * Supabase 用户认证服务
 * 封装注册、登录、退出、获取当前用户等操作
 */
import { supabase } from '@/config/supabase.config'

export interface AuthUser {
  id: string
  username: string
  email?: string
}

/**
 * 获取当前已登录用户（异步，从 Supabase session 获取）
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) return null

  const user = session.user
  return {
    id: user.id,
    username: user.user_metadata?.username || user.email?.split('@')[0] || '用户',
    email: user.email,
  }
}

/**
 * 同步版本 - 从本地缓存快速判断是否已登录
 * 用于路由守卫等需要同步判断的场景
 */
export function isLoggedIn(): boolean {
  const storageKey = Object.keys(localStorage).find(k =>
    k.startsWith('sb-') && k.endsWith('-auth-token')
  )
  if (!storageKey) return false
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '{}')
    return !!data?.access_token
  } catch {
    return false
  }
}

/**
 * 带超时的 Promise 包装
 */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label}超时（${ms / 1000}秒），请检查网络连接`)), ms)
    ),
  ])
}

/**
 * 用户名 + 密码注册
 * Supabase Auth 使用 email 作为主标识，用 username@robotcare.app 构造虚拟邮箱
 */
export async function signUp(
  username: string,
  password: string
): Promise<AuthUser> {
  const email = `${username}@robotcare.app`

  const { data, error } = await withTimeout(
    supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    }),
    15000,
    '注册请求'
  )

  if (error) throw error
  if (!data.user) throw new Error('注册失败')

  // Supabase 对已存在用户返回空 identities（不会报错）
  if (data.user.identities && data.user.identities.length === 0) {
    throw new Error('该用户名已被注册')
  }

  return {
    id: data.user.id,
    username,
    email: data.user.email,
  }
}

/**
 * 用户名 + 密码登录
 */
export async function logIn(
  username: string,
  password: string
): Promise<AuthUser> {
  const email = `${username}@robotcare.app`

  const { data, error } = await withTimeout(
    supabase.auth.signInWithPassword({
      email,
      password,
    }),
    15000,
    '登录请求'
  )

  if (error) throw error
  if (!data.user) throw new Error('登录失败')

  return {
    id: data.user.id,
    username: data.user.user_metadata?.username || username,
    email: data.user.email,
  }
}

/**
 * 退出登录
 */
export async function logOut() {
  await supabase.auth.signOut()
}

/**
 * 将 Supabase 错误信息转为中文提示
 */
export function getAuthErrorMessage(error: unknown): string {
  const err = error as { message?: string; status?: number }
  const msg = err.message?.toLowerCase() || ''

  if (msg.includes('user already registered')) return '该用户名已被注册'
  if (msg.includes('invalid login credentials')) return '用户名或密码错误'
  if (msg.includes('email not confirmed')) return '账号未验证'
  if (msg.includes('too many requests')) return '操作过于频繁，请稍后再试'
  if (msg.includes('password should be at least')) return '密码至少6位'
  if (msg.includes('signup is disabled')) return '注册功能已关闭'
  if (msg.includes('network')) return '网络连接失败，请检查网络'

  return err.message || '操作失败，请稍后重试'
}
