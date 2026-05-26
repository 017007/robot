import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { BottomNav } from '@/components/layout/BottomNav'
import { ToastContainer } from '@/components/ui/toast'
import { useThemeStore } from '@/store/theme.store'

import { HomePage } from '@/pages/HomePage'
import { ControlPage } from '@/pages/ControlPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { LoginPage } from '@/pages/LoginPage'
import { PatrolPointPage } from '@/pages/PatrolPointPage'
import { ExercisePage } from '@/pages/ExercisePage'
import { HistoryPage } from '@/pages/HistoryPage'
import { VoiceChatPage } from '@/pages/VoiceChatPage'
import { AlarmPage } from '@/pages/AlarmPage'

import { isLoggedIn } from '@/services/auth.service'

import { MessageCenterPage } from '@/pages/MessageCenterPage'
import { PatrolMapPage } from '@/pages/PatrolMapPage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  if (!isLoggedIn()) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return <>{children}</>
}

export default function App() {
  // 关键：APP 一加载立刻初始化主题，给 html 挂上主题类名
  const initTheme = useThemeStore(s => s.initTheme)
  useEffect(() => {
    initTheme()
  }, [initTheme])

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-background max-w-lg mx-auto relative">
        <ToastContainer />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<RequireAuth><HomePage /></RequireAuth>} />
          <Route path="/control" element={<RequireAuth><ControlPage /></RequireAuth>} />
          <Route path="/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="/patrol-point" element={<RequireAuth><PatrolPointPage /></RequireAuth>} />
          <Route path="/exercise" element={<RequireAuth><ExercisePage /></RequireAuth>} />
          <Route path="/history" element={<RequireAuth><HistoryPage /></RequireAuth>} />
          <Route path="/voice-chat" element={<RequireAuth><VoiceChatPage /></RequireAuth>} />
          <Route path="/alarms" element={<RequireAuth><AlarmPage /></RequireAuth>} />
          <Route path="/sleep" element={<RequireAuth><PlaceholderPage title="睡眠监测" /></RequireAuth>} />
          <Route path="/entertainment" element={<RequireAuth><PlaceholderPage title="娱乐影音" /></RequireAuth>} />
          <Route path="/health" element={<RequireAuth><PlaceholderPage title="健康监测" /></RequireAuth>} />
          <Route path="/messages" element={<RequireAuth><MessageCenterPage /></RequireAuth>} />
          <Route path="/patrol-map" element={<PatrolMapPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <BottomNav />
      </div>
    </BrowserRouter>
  )
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => window.history.back()} className="touch-target">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-lg font-bold text-foreground">{title}</h1>
        </div>
      </header>
      <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
        <p className="text-muted-foreground">该功能正在开发中...</p >
      </div>
    </div>
  )
}