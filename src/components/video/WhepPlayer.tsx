import { useState, useEffect, useRef, useCallback } from 'react'
import { VideoOff, Loader2, WifiOff, AlertTriangle, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { WhepConnectionState } from '@/types/stream.types'
import { DEFAULT_ICE_SERVERS } from '@/types/stream.types'

interface WhepPlayerProps {
  whepUrl?: string | null
  autoConnect?: boolean
  iceServers?: RTCIceServer[]
  onStateChange?: (state: WhepConnectionState) => void
  onError?: (error: Error) => void
}

export function WhepPlayer({
  whepUrl,
  autoConnect = true,
  iceServers = DEFAULT_ICE_SERVERS,
  onStateChange,
  onError,
}: WhepPlayerProps) {
  const [connectionState, setConnectionState] = useState<WhepConnectionState>('idle')
  const [errorMessage, setErrorMessage] = useState<string>('')

  const videoRef = useRef<HTMLVideoElement>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const mountedRef = useRef(true)
  const streamRef = useRef<MediaStream | null>(null)

  const updateState = useCallback((state: WhepConnectionState) => {
    if (!mountedRef.current) return
    setConnectionState(state)
    onStateChange?.(state)
  }, [onStateChange])

  // 统一资源清理
  const cleanup = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }

    if (pcRef.current) {
      pcRef.current.close()
      pcRef.current = null
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  // 核心 WHEP 连接逻辑
  const connect = useCallback(async (url: string) => {
    console.log('[WHEP] 开始连接地址：', url)
    cleanup()
    updateState('connecting')
    setErrorMessage('')

    const abortController = new AbortController()
    abortRef.current = abortController
    // 10秒连接超时
    const timeoutId = setTimeout(() => {
      abortController.abort()
    }, 10000)

    try {
      // 初始化 WebRTC 连接
      const pc = new RTCPeerConnection({ iceServers })
      pcRef.current = pc

      // 仅接收视频流
      pc.addTransceiver('video', { direction: 'recvonly' })

      // 监听连接状态
      pc.onconnectionstatechange = () => {
        if (!mountedRef.current) return
        switch (pc.connectionState) {
          case 'connected':
            updateState('connected')
            console.log('[WHEP] 连接成功')
            break
          case 'disconnected':
          case 'failed':
            updateState('disconnected')
            console.log('[WHEP] 连接断开/失败')
            break
          case 'closed':
            updateState('idle')
            break
        }
      }

      // 接收远端视频流
      pc.ontrack = (event) => {
        if (!mountedRef.current || !videoRef.current) return
        streamRef.current = event.streams[0]
        videoRef.current.srcObject = event.streams[0]
      }

      // 创建本地 SDP
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      const localDesc = pc.localDescription
      if (!localDesc) throw new Error('生成SDP失败')

      // 发起跨域请求（增加标准CORS头）
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp',
        },
        body: localDesc.sdp,
        signal: abortController.signal,
        mode: 'cors',
        credentials: 'omit'
      })

      if (!response.ok) {
        throw new Error(`服务返回异常，状态码：${response.status}`)
      }

      // 设置远端 SDP
      const answerSdp = await response.text()
      await pc.setRemoteDescription({
        type: 'answer',
        sdp: answerSdp,
      })

    } catch (err) {
      if (!mountedRef.current) return
      // 区分超时、网络、业务错误
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMessage('连接超时，请检查流状态或网络')
      } else {
        const error = err instanceof Error ? err : new Error(String(err))
        setErrorMessage(error.message)
        onError?.(error)
      }
      updateState('error')
      cleanup()
    } finally {
      clearTimeout(timeoutId)
    }
  }, [iceServers, cleanup, updateState, onError])

  // 地址变化自动重连
  useEffect(() => {
    mountedRef.current = true

    if (whepUrl && autoConnect) {
      connect(whepUrl)
    } else {
      cleanup()
      updateState('idle')
    }

    return () => {
      mountedRef.current = false
      cleanup()
    }
  }, [whepUrl, autoConnect, connect, cleanup, updateState])

  // 手动重试
  const handleRetry = () => {
    if (whepUrl) connect(whepUrl)
  }

  // 状态UI配置
  const stateConfig: Record<WhepConnectionState, {
    icon: React.ReactNode
    text: string
    action?: React.ReactNode
  }> = {
    idle: {
      icon: <VideoOff className="h-10 w-10" />,
      text: whepUrl ? '就绪' : '等待画面...',
    },
    connecting: {
      icon: <Loader2 className="h-10 w-10 animate-spin" />,
      text: '连接中...',
    },
    connected: {
      icon: null,
      text: '',
    },
    disconnected: {
      icon: <WifiOff className="h-10 w-10" />,
      text: '连接已断开',
    },
    error: {
      icon: <AlertTriangle className="h-10 w-10" />,
      text: errorMessage || '连接失败',
      action: (
        <button
          onClick={handleRetry}
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          重新连接
        </button>
      ),
    },
  }

  const currentState = stateConfig[connectionState]

  return (
    <div className="relative rounded-2xl overflow-hidden shadow aspect-video bg-foreground/5">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={cn(
          'w-full h-full object-cover',
          connectionState !== 'connected' && 'opacity-0'
        )}
      />

      {connectionState !== 'connected' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          {currentState.icon}
          <span className="text-sm">{currentState.text}</span>
          {currentState.action}
        </div>
      )}
    </div>
  )
}