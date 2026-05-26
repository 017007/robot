import { MQTT_CONFIG, TOPICS } from '@/config/mqtt.config'
import { useRobotStore } from '@/store/robot.store'

declare global {
  interface Window {
    mqtt: {
      connect: (url: string, options: Record<string, unknown>) => MqttClientInstance
    }
  }
}

interface MqttClientInstance {
  on: (event: string, callback: (...args: unknown[]) => void) => void
  subscribe: (topic: string, options: Record<string, unknown>, callback?: (err: unknown) => void) => void
  publish: (topic: string, message: string | Uint8Array, options?: Record<string, unknown>) => void
  end: (force?: boolean) => void
  connected: boolean
}

type MessageHandler = (topic: string, payload: string) => void

class MqttService {
  private client: MqttClientInstance | null = null
  private handlers: Map<string, Set<MessageHandler>> = new Map()
  private _connected = false
  private _connecting = false
  private listeners: Set<() => void> = new Set()

  get connected() {
    return this._connected
  }
  get connecting() {
    return this._connecting
  }

  private notify() {
    this.listeners.forEach(fn => fn())
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  connect() {
    if (this._connecting) return
    if (this.client) {
      this.client.end(true)
      this.client = null
    }
    if (!window.mqtt) {
      console.error('[MQTT] mqtt.js not loaded from CDN')
      return
    }
    this._connecting = true
    this.notify()

    const url = `wss://${MQTT_CONFIG.broker.replace('wss://', '')}:${MQTT_CONFIG.port}/mqtt`
    console.log('[MQTT] Connecting to:', url, 'clientId:', MQTT_CONFIG.clientId)

    const options = {
      clientId: MQTT_CONFIG.clientId,
      username: MQTT_CONFIG.username,
      password: MQTT_CONFIG.password,
      keepalive: MQTT_CONFIG.keepalive,
      reconnectPeriod: MQTT_CONFIG.reconnectPeriod,
      connectTimeout: MQTT_CONFIG.connectTimeout,
      clean: true,
      protocolVersion: 4,
    }

    try {
      this.client = window.mqtt.connect(url, options)

      this.client.on('connect', () => {
        console.log('[MQTT] Connected to broker!')
        this._connected = true
        this._connecting = false
        this.notify()

        useRobotStore.getState().setMqttConnected(true)
        useRobotStore.getState().updateStatus({ online: true })

        this.subscribeDefaultTopics()
      })

      this.client.on('message', (topic: unknown, message: unknown) => {
        const topicStr = String(topic)
        let payload: string
        if (message instanceof Uint8Array) {
          payload = new TextDecoder().decode(message)
        } else {
          payload = String(message)
        }
        console.log(`[MQTT] Received: ${topicStr}`, payload)
        const topicHandlers = this.handlers.get(topicStr)
        if (topicHandlers) {
          topicHandlers.forEach(handler => {
            try {
              handler(topicStr, payload)
            } catch (e) {
              console.error('[MQTT] Handler error:', e)
            }
          })
        }
      })

      this.client.on('error', (err: unknown) => {
        console.error('[MQTT] Error:', err)
        this._connecting = false
        this.notify()

        useRobotStore.getState().setMqttConnected(false)
        useRobotStore.getState().updateStatus({ online: false })
      })

      this.client.on('close', () => {
        console.log('[MQTT] Disconnected')
        this._connected = false
        this._connecting = false
        this.notify()

        useRobotStore.getState().setMqttConnected(false)
        useRobotStore.getState().updateStatus({ online: false })
      })

      this.client.on('reconnect', () => {
        console.log('[MQTT] Reconnecting...')
        this._connecting = true
        this.notify()
      })

    } catch (err) {
      console.error('[MQTT] Connection failed:', err)
      this._connecting = false
      this.notify()

      useRobotStore.getState().setMqttConnected(false)
      useRobotStore.getState().updateStatus({ online: false })
    }
  }

  private subscribeDefaultTopics() {
    if (!this.client) return
    const topics = [
      TOPICS.STATUS_REPORT,
      TOPICS.ALARM_REPORT,
      TOPICS.TASK_FEEDBACK,
      TOPICS.DEVICE_HEARTBEAT,
      TOPICS.HEALTH_DATA,
      TOPICS.CAMERA_IMAGE,
      TOPICS.VOLTAGES,
    ]
    topics.forEach(topic => {
      this.client!.subscribe(topic, { qos: 1 }, (err: unknown) => {
        if (err) {
          console.error(`[MQTT] Subscribe failed: ${topic}`, err)
        } else {
          console.log(`[MQTT] Subscribed: ${topic}`)
        }
      })
    })
  }

  publish(topic: string, payload: object | string) {
    if (!this.client || !this._connected) {
      console.warn('[MQTT] Not connected, cannot publish')
      return false
    }
    const message = typeof payload === 'string' ? payload : JSON.stringify(payload)
    this.client.publish(topic, message, { qos: 1 })
    console.log(`[MQTT] Published: ${topic}`, message)
    return true
  }

  publishRaw(topic: string, payload: string | Uint8Array) {
    if (!this.client || !this._connected) {
      console.warn('[MQTT] 未连接，无法发送指令')
      return false
    }
    this.client.publish(topic, payload, { qos: 1 })
    console.log(`[MQTT] 下发指令成功：${topic}`, payload)
    return true
  }

  onMessage(topic: string, handler: MessageHandler) {
    if (!this.handlers.has(topic)) {
      this.handlers.set(topic, new Set())
    }
    this.handlers.get(topic)!.add(handler)
    return () => {
      this.handlers.get(topic)?.delete(handler)
    }
  }

  disconnect() {
    if (this.client) {
      this.client.end()
      this.client = null
      this._connected = false
      this._connecting = false
      this.notify()

      useRobotStore.getState().setMqttConnected(false)
      useRobotStore.getState().updateStatus({ online: false })
    }
  }
}

export const mqttService = new MqttService()