import { useState, useRef, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import type { JoystickOutput, JoystickConfig, JoystickSize } from '@/types/joystick.types'
import { DEFAULT_JOYSTICK_CONFIG, JOYSTICK_SIZE_MAP } from '@/types/joystick.types'

interface JoystickControlProps {
  disabled?: boolean
  size?: JoystickSize
  config?: Partial<JoystickConfig>
  onMove?: (output: JoystickOutput) => void
  onStop?: () => void
}

const DIRECTION_SECTORS = [
  { min: 315, max: 360, dir: 'forward' as const },
  { min: 0, max: 45, dir: 'forward' as const },
  { min: 45, max: 135, dir: 'right' as const },
  { min: 135, max: 225, dir: 'backward' as const },
  { min: 225, max: 315, dir: 'left' as const },
]

function angleToDirection(angleDeg: number): 'forward' | 'backward' | 'left' | 'right' {
  const a = ((angleDeg % 360) + 360) % 360
  for (const sector of DIRECTION_SECTORS) {
    if (a >= sector.min && a < sector.max) return sector.dir
  }
  return 'forward'
}

export function JoystickControl({
  disabled = false,
  size = 'md',
  config: configOverride = {},
  onMove,
  onStop,
}: JoystickControlProps) {
  const mergedConfig: JoystickConfig = { ...DEFAULT_JOYSTICK_CONFIG, ...configOverride }
  const sizeConfig = JOYSTICK_SIZE_MAP[size]
  const stickMaxRadius = sizeConfig.stickRadius

  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 })
  const [isActive, setIsActive] = useState(false)

  const baseRef = useRef<HTMLDivElement>(null)
  const isDragging = useRef(false)
  const lastSendTime = useRef(0)
  const animFrameId = useRef(0)
  const lastOutput = useRef<JoystickOutput | null>(null)
  // 使用 ref 保持动画循环中能获取最新的偏移值
  const offsetRef = useRef({ x: 0, y: 0 })

  // 保持 ref 与 state 同步
  offsetRef.current = stickOffset

  const computeOutput = useCallback((dx: number, dy: number): JoystickOutput => {
    const distance = Math.sqrt(dx * dx + dy * dy)
    const clampedDist = Math.min(distance, stickMaxRadius)

    if (clampedDist < mergedConfig.deadzone * stickMaxRadius) {
      return { direction: 'stop', speed: 0, angle: 0, distance: 0 }
    }

    const normalizedDist = (clampedDist - mergedConfig.deadzone * stickMaxRadius) /
      (stickMaxRadius - mergedConfig.deadzone * stickMaxRadius)
    const speed = Math.round(Math.min(1, Math.max(0, normalizedDist)) * 100)

    const angleRad = Math.atan2(dx, -dy)
    const angleDeg = ((angleRad * 180) / Math.PI + 360) % 360

    const direction = angleToDirection(angleDeg)

    return {
      direction,
      speed,
      angle: Math.round(angleDeg),
      distance: Math.round((clampedDist / stickMaxRadius) * 100) / 100,
    }
  }, [stickMaxRadius, mergedConfig.deadzone])

  const updateOffset = useCallback((clientX: number, clientY: number) => {
    if (!baseRef.current) return
    const rect = baseRef.current.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2

    let dx = clientX - centerX
    let dy = clientY - centerY
    const dist = Math.sqrt(dx * dx + dy * dy)

    if (dist > stickMaxRadius) {
      dx = (dx / dist) * stickMaxRadius
      dy = (dy / dist) * stickMaxRadius
    }

    setStickOffset({ x: dx, y: dy })
  }, [stickMaxRadius])

  const startAnimLoop = useCallback(() => {
    const loop = () => {
      if (!isDragging.current) return

      const offset = offsetRef.current
      const output = computeOutput(offset.x, offset.y)
      const now = Date.now()

      if (output.direction !== 'stop' &&
          now - lastSendTime.current >= mergedConfig.throttleInterval) {
        const last = lastOutput.current
        if (!last ||
            last.direction !== output.direction ||
            Math.abs(last.speed - output.speed) > 5) {
          onMove?.(output)
          lastSendTime.current = now
          lastOutput.current = output
        }
      }

      animFrameId.current = requestAnimationFrame(loop)
    }
    animFrameId.current = requestAnimationFrame(loop)
  }, [computeOutput, mergedConfig.throttleInterval, onMove])

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (disabled) return
    e.preventDefault()
    isDragging.current = true
    setIsActive(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    updateOffset(e.clientX, e.clientY)
    startAnimLoop()
  }, [disabled, updateOffset, startAnimLoop])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging.current) return
    e.preventDefault()
    updateOffset(e.clientX, e.clientY)
  }, [updateOffset])

  const handlePointerUp = useCallback(() => {
    if (!isDragging.current) return
    isDragging.current = false
    setIsActive(false)
    cancelAnimationFrame(animFrameId.current)
    setStickOffset({ x: 0, y: 0 })
    lastOutput.current = null
    onStop?.()
  }, [onStop])

  useEffect(() => {
    return () => cancelAnimationFrame(animFrameId.current)
  }, [])

  return (
    <div
      ref={baseRef}
      className={cn(
        'relative select-none touch-none',
        disabled && 'opacity-50 pointer-events-none'
      )}
      style={{ width: sizeConfig.baseSize, height: sizeConfig.baseSize }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* 底座 */}
      <div
        className={cn(
          'absolute inset-0 rounded-full border-2 transition-all duration-200',
          isActive
            ? 'border-primary/40 bg-primary/5 shadow-lg shadow-primary/10'
            : 'border-border bg-secondary/40'
        )}
      >
        {/* 方向指示标记 */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 text-xs text-muted-foreground/40 select-none">↑</div>
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs text-muted-foreground/40 select-none">↓</div>
        <div className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground/40 select-none">←</div>
        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground/40 select-none">→</div>

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-muted-foreground/20" />
      </div>

      {/* 摇杆手柄 */}
      <div
        className={cn(
          'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full',
          'flex items-center justify-center',
          'border-2 transition-shadow duration-150',
          isActive
            ? 'bg-card border-primary/40 shadow-xl shadow-primary/20'
            : 'bg-card border-border/60 shadow-md',
          'cursor-grab active:cursor-grabbing'
        )}
        style={{
          width: sizeConfig.stickSize,
          height: sizeConfig.stickSize,
          transform: `translate(calc(${stickOffset.x}px - 50%), calc(${stickOffset.y}px - 50%))`,
          transition: isDragging.current
            ? 'none'
            : 'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s',
        }}
      >
        <div
          className={cn(
            'w-3 h-3 rounded-full transition-colors duration-200',
            isActive ? 'bg-primary' : 'bg-muted-foreground/40'
          )}
        />
      </div>
    </div>
  )
}
