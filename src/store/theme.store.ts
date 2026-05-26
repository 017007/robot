import { create } from 'zustand'

// 1. 明确主题类型，和你页面代码完全对齐
export type ThemeMode = 'light' | 'dark' | 'eye-care'

interface ThemeState {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
  initTheme: () => void
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'light',

  setMode: (mode) => {
    localStorage.setItem('app-theme', mode)
    applyTheme(mode) // 核心：确保每次切换都调用
    set({ mode })
  },

  initTheme: () => {
    const saved = localStorage.getItem('app-theme') as ThemeMode
    if (saved) {
      applyTheme(saved)
      set({ mode: saved })
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      const defaultMode = prefersDark ? 'dark' : 'light'
      applyTheme(defaultMode)
      set({ mode: defaultMode })
    }
  }
}))

// 2. 关键：确保 applyTheme 正确给根元素加类名
function applyTheme(mode: ThemeMode) {
  const root = document.documentElement

  // 先移除所有主题类，避免叠加冲突
  root.classList.remove('theme-light', 'theme-dark', 'theme-eyecare')

  // 再加上当前主题类
  switch (mode) {
    case 'dark':
      root.classList.add('theme-dark')
      break
    case 'eye-care':
      root.classList.add('theme-eyecare')
      break
    default:
      root.classList.add('theme-light')
  }
}