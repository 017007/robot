import { create } from 'zustand'
import type {
  RobotOpState,
  RobotSettings,
} from '@/types/robot-state.types'
import { DEFAULT_ROBOT_SETTINGS } from '@/types/robot-state.types'
import { mqttService } from '@/services/mqtt.service'
import { TOPICS } from '@/config/mqtt.config'

// ========== 严格按照机器人硬件状态定义 ==========
export enum RobotState {
  IDLE = 0,        // 空闲
  MANUAL = 1,      // 手动控制
  PATROL = 2,      // 自动巡逻
  GO_HOME = 3,     // 返回起点
  CHARGING = 4,    // 充电
  ALARM = 5        // 火警报警
}

// ========== 任务指令定义 ==========
export enum TaskCommand {
  NONE = 0,         // 无任务
  PAUSE_PATROL = 1, // 暂停任务
  RESUME_PATROL = 2,// 继续任务
  CANCEL_PATROL = 3 // 取消任务
}

type TaskCommandType = 0 | 1 | 2 | 3

interface RobotStatus {
  online: boolean
  battery: number
  signal: 'strong' | 'medium' | 'weak'
  deviceId: string
  nucStatus: 'running' | 'stopped' | 'error'
}

interface ControlLog {
  id: string
  type: string
  detail: string
  timestamp: number
  success: boolean
}

export interface RobotTask {
  id: string
  type: 'clean' | 'mop' | 'custom'
  name: string
  status: 'running' | 'completed' | 'failed' | 'returning'
  createdAt: number
}

interface SystemMessage {
  id: string
  type: 'info' | 'success' | 'warning'
  title: string
  content: string
  timestamp: number
  read: boolean
}

interface RobotStore {
  status: RobotStatus
  mqttConnected: boolean
  mqttConnecting: boolean
  controlLogs: ControlLog[]
  tasks: RobotTask[]
  currentTask: RobotTask | null
  unreadAlarms: number
  messages: SystemMessage[]
  unreadMessages: number

  robotState: RobotOpState
  manualTimeoutId: number | null
  lastManualActivity: number

  settings: RobotSettings

  setMqttConnected: (val: boolean) => void
  updateStatus: (s: Partial<RobotStatus>) => void
  addControlLog: (log: ControlLog) => void
  addTask: (task: RobotTask) => void
  setCurrentTask: (task: RobotTask | null) => void
  setUnreadAlarms: (count: number) => void
  setUnreadMessages: (count: number) => void
  addMessage: (msg: Omit<SystemMessage, 'id' | 'timestamp' | 'read'>) => void
  markMsgRead: (msgId: string) => void
  markAllMsgRead: () => void
  updateAllMsgRead: () => void
  clearMessages: () => void
  clearAllMessages: () => void
  refreshUnreadMsgCount: () => void

  updateRobotState: (state: RobotOpState, data?: { battery?: number }) => void
  sendStateCommand: (targetState: RobotOpState, action?: TaskCommandType) => boolean
  recordManualActivity: () => void
  startManualTimeout: () => void
  stopManualTimeout: () => void

  updateSettings: (s: Partial<RobotSettings>) => void
  loadSettings: () => void
}

export const useRobotStore = create<RobotStore>((set, get) => {
  let stateSyncTimer: ReturnType<typeof setInterval> | null = null

  // 只修改为相对路径，POST请求完全保留（你之前成功就是这个逻辑）
  const syncToWeb = (targetState: number) => {
    try {
      fetch('/api/robot/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetState })
      }).catch(() => {})
    } catch {}
  }

  // 下发纯状态指令
  const publishStateOnly = (targetState: number) => {
    const msg = {
      cmdType: "state",
      targetState: targetState
    };
    mqttService.publish(TOPICS.CMD_STATE, msg);
    syncToWeb(targetState);
  };

  // 下发状态+任务指令
  const publishStateWithAction = (targetState: number, action: number) => {
    const msg = {
      cmdType: "state",
      targetState: targetState,
      action: action
    };
    mqttService.publish(TOPICS.CMD_STATE, msg);
    syncToWeb(targetState);
  };

  // 10秒定时上报当前状态
  const startStateSync = () => {
    publishStateOnly(get().robotState as number);
    stateSyncTimer = setInterval(() => {
      publishStateOnly(get().robotState as number);
    }, 10000);
  };

  const stopStateSync = () => {
    if (stateSyncTimer) {
      clearInterval(stateSyncTimer);
      stateSyncTimer = null;
    }
  };

  return {
    status: {
      online: false,
      battery: 0,
      signal: 'weak',
      deviceId: 'PATROL-001',
      nucStatus: 'stopped',
    },
    mqttConnected: false,
    mqttConnecting: false,
    controlLogs: [],
    tasks: [],
    currentTask: null,
    unreadAlarms: 0,
    messages: [],
    unreadMessages: 0,

    robotState: RobotState.IDLE as RobotOpState,
    manualTimeoutId: null,
    lastManualActivity: 0,
    settings: { ...DEFAULT_ROBOT_SETTINGS },

    setMqttConnected: (val) => {
      set({ mqttConnected: val });
      val ? startStateSync() : stopStateSync();
    },

    updateStatus: (newStatus) =>
      set((state) => ({ status: { ...state.status, ...newStatus } })),
    addControlLog: (log) =>
      set((state) => ({ controlLogs: [log, ...state.controlLogs] })),
    addTask: (task) =>
      set((state) => ({ tasks: [task, ...state.tasks] })),

    setCurrentTask: (task) => set({ currentTask: task }),
    setUnreadAlarms: (count) => set({ unreadAlarms: count }),
    setUnreadMessages: (count) => set({ unreadMessages: count }),

    addMessage: (msg) => {
      const newMsg: SystemMessage = {
        ...msg,
        id: `msg_${Date.now()}`,
        timestamp: Date.now(),
        read: false,
      };
      set((state) => {
        const newList = [newMsg, ...state.messages];
        return { messages: newList, unreadMessages: newList.filter(m => !m.read).length };
      });
    },

    markMsgRead: (msgId) => {
      set(state => {
        const newList = state.messages.map(item =>
          item.id === msgId ? { ...item, read: true } : item
        );
        return { messages: newList, unreadMessages: newList.filter(m => !m.read).length };
      });
    },

    markAllMsgRead: () => {
      set(state => ({
        messages: state.messages.map(item => ({ ...item, read: true })),
        unreadMessages: 0,
      }));
    },

    updateAllMsgRead: () => {
      set(state => ({
        messages: state.messages.map(item => ({ ...item, read: true })),
        unreadMessages: 0,
      }));
    },

    clearMessages: () => set({ messages: [], unreadMessages: 0 }),
    clearAllMessages: () => set({ messages: [], unreadMessages: 0 }),

    refreshUnreadMsgCount: () => {
      const list = get().messages;
      set({ unreadMessages: list.filter(m => !m.read).length });
    },

    updateRobotState: (newState, data) => {
      if (data?.battery !== undefined) get().updateStatus({ battery: data.battery });
      set({ robotState: newState });
    },

    // 下发状态+任务指令，默认无任务
    sendStateCommand: (targetState, action = TaskCommand.NONE) => {
      const { mqttConnected } = get();
      if (!mqttConnected) return false;

      set({ robotState: targetState });
      publishStateWithAction(targetState as number, action);
      return true;
    },

    recordManualActivity: () => set({ lastManualActivity: Date.now() }),

    startManualTimeout: () => {
      const state = get();
      state.stopManualTimeout();
      set({ lastManualActivity: Date.now() });

      const timeoutMs = (state.settings.manualTimeout || 60) * 1000;
      if (timeoutMs <= 0) return;

      const id = window.setInterval(() => {
        const current = get();
        if ((current.robotState as number) !== RobotState.MANUAL) {
          current.stopManualTimeout();
          return;
        }
        if (Date.now() - current.lastManualActivity >= timeoutMs) {
          current.stopManualTimeout();
          current.sendStateCommand(RobotState.IDLE as RobotOpState);
        }
      }, 5000);
      set({ manualTimeoutId: id });
    },

    stopManualTimeout: () => {
      const { manualTimeoutId } = get();
      if (manualTimeoutId !== null) {
        clearInterval(manualTimeoutId);
        set({ manualTimeoutId: null });
      }
    },

    updateSettings: (partial) => {
      const newSettings = { ...get().settings, ...partial };
      set({ settings: newSettings });
      localStorage.setItem('robot_settings', JSON.stringify(newSettings));
      if (get().mqttConnected) {
        mqttService.publish(TOPICS.CMD_SETTINGS, {
          cmdType: 'settings',
          settings: partial,
        });
      }
    },

    loadSettings: () => {
      try {
        const saved = localStorage.getItem('robot_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          set({ settings: { ...DEFAULT_ROBOT_SETTINGS, ...parsed } });
        }
      } catch {}
    },
  };
});