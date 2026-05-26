/**
 * ============================================================
 * Supabase 配置文件 - 用户认证服务
 * ============================================================
 *
 * 【配置步骤】
 * 1. 前往 https://supabase.com 注册（GitHub 一键登录）
 * 2. 创建一个新 Project（Free 计划，选择离你最近的 Region）
 * 3. 进入 Project Settings → API，获取以下两个值：
 *    - Project URL（即 supabaseUrl）
 *    - anon public key（即 supabaseAnonKey）
 * 4. 将获取到的值填入下方对应位置
 *
 * 【免费额度】
 * - 50,000 月活用户
 * - 500MB 数据库
 * - 1GB 文件存储
 * - 对于本项目完全够用
 * ============================================================
 */
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL: string = 'https://wpvhpxxdwsvuvkwbfdfr.supabase.co'
const SUPABASE_ANON_KEY: string = 'sb_publishable_mvY_3aYZOSLurQmjWgTtcw_o5WB_uCI'
/**
 * Supabase 客户端实例（全局单例）
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

/**
 * 检查 Supabase 是否已正确配置（非占位符）
 */
export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_URL !== 'YOUR_SUPABASE_URL' &&
    SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY'
  )
}
