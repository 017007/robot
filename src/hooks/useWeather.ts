import { useState, useEffect } from 'react'

interface WeatherData {
  temperature: number
  description: string
  icon: 'sun' | 'cloud' | 'rain' | 'snow' | 'fog' | 'storm'
}

const weatherCodeMap: Record<number, { desc: string; icon: WeatherData['icon'] }> = {
  0: { desc: '晴', icon: 'sun' },
  1: { desc: '大部晴朗', icon: 'sun' },
  2: { desc: '多云', icon: 'cloud' },
  3: { desc: '阴天', icon: 'cloud' },
  45: { desc: '雾', icon: 'fog' },
  48: { desc: '雾凇', icon: 'fog' },
  51: { desc: '小毛雨', icon: 'rain' },
  53: { desc: '毛雨', icon: 'rain' },
  55: { desc: '大毛雨', icon: 'rain' },
  61: { desc: '小雨', icon: 'rain' },
  63: { desc: '中雨', icon: 'rain' },
  65: { desc: '大雨', icon: 'rain' },
  71: { desc: '小雪', icon: 'snow' },
  73: { desc: '中雪', icon: 'snow' },
  75: { desc: '大雪', icon: 'snow' },
  80: { desc: '阵雨', icon: 'rain' },
  81: { desc: '中阵雨', icon: 'rain' },
  82: { desc: '大阵雨', icon: 'storm' },
  95: { desc: '雷暴', icon: 'storm' },
  96: { desc: '雷暴+小冰雹', icon: 'storm' },
  99: { desc: '雷暴+大冰雹', icon: 'storm' },
}

function getWeatherInfo(code: number) {
  return weatherCodeMap[code] || { desc: '未知', icon: 'cloud' as const }
}

/**
 * 通过 IP 定位获取坐标（比浏览器 Geolocation 更可靠）
 * 使用免费 API，无需 Key
 */
async function getLocationByIP(): Promise<{ lat: number; lon: number }> {
  // 尝试多个免费 IP 定位 API，确保可用性
  try {
    const res = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(5000) })
    if (res.ok) {
      const data = await res.json()
      if (data.latitude && data.longitude) {
        console.log('[Weather] IP定位成功:', data.city, data.latitude, data.longitude)
        return { lat: data.latitude, lon: data.longitude }
      }
    }
  } catch {
    console.warn('[Weather] ipapi.co failed, trying fallback...')
  }

  try {
    const res = await fetch('http://ip-api.com/json/?fields=lat,lon,city', { signal: AbortSignal.timeout(5000) })
    if (res.ok) {
      const data = await res.json()
      if (data.lat && data.lon) {
        console.log('[Weather] IP定位(备用)成功:', data.city, data.lat, data.lon)
        return { lat: data.lat, lon: data.lon }
      }
    }
  } catch {
    console.warn('[Weather] ip-api.com also failed')
  }

  throw new Error('IP定位失败')
}

/**
 * 获取坐标：优先浏览器定位，失败后用 IP 定位
 */
async function getCoordinates(): Promise<{ lat: number; lon: number }> {
  // 先尝试浏览器 Geolocation
  if (navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 5000,
          enableHighAccuracy: false,
        })
      })
      console.log('[Weather] 浏览器定位成功:', pos.coords.latitude, pos.coords.longitude)
      return { lat: pos.coords.latitude, lon: pos.coords.longitude }
    } catch (err) {
      console.warn('[Weather] 浏览器定位失败，尝试IP定位...', (err as GeolocationPositionError).message)
    }
  }

  // 回退到 IP 定位
  return getLocationByIP()
}

export function useWeather() {
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function fetchWeather(lat: number, lon: number) {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`
        const res = await fetch(url)
        if (!res.ok) throw new Error('天气服务请求失败')
        const data = await res.json()

        if (cancelled) return

        const temp = Math.round(data.current.temperature_2m)
        const code = data.current.weather_code
        const info = getWeatherInfo(code)

        console.log(`[Weather] 坐标(${lat}, ${lon}) → ${temp}°C, ${info.desc}`)

        setWeather({
          temperature: temp,
          description: info.desc,
          icon: info.icon,
        })
      } catch (err) {
        if (!cancelled) {
          console.error('[Weather] Fetch error:', err)
          setError('获取天气失败')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    async function loadWeather() {
      try {
        const { lat, lon } = await getCoordinates()
        await fetchWeather(lat, lon)
      } catch {
        if (!cancelled) {
          console.error('[Weather] 所有定位方式都失败')
          setError('定位失败')
          setLoading(false)
        }
      }
    }

    loadWeather()

    // 每30分钟刷新一次
    const interval = setInterval(() => {
      loadWeather()
    }, 30 * 60 * 1000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return { weather, loading, error }
}