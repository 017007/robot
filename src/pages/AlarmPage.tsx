import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ShieldAlert,
  Navigation,
  BatteryWarning,
  RefreshCw,
  Clock,
  ChevronLeft
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { mqttService } from "@/services/mqtt.service";
import { TOPICS } from "@/config/mqtt.config";
import { useRobotStore } from "@/store/robot.store";

type PatrolAlarmType =
  | "边界越界"
  | "障碍物阻挡"
  | "电量过低"
  | "设备故障"
  | "路径丢失";

interface PatrolAlarm {
  id: string;
  robotId: string;
  type: PatrolAlarmType;
  description: string;
  createTime: string;
  status: "pending" | "processing" | "resolved";
}

export function AlarmPage() {
  const navigate = useNavigate();
  const [alarms, setAlarms] = useState<PatrolAlarm[]>([]);
  const [loading, setLoading] = useState(true);
  const { mqttConnected } = useRobotStore();

  // 格式化当前时间
  const getNowTime = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  };

  // 刷新告警列表
  const fetchAlarms = async () => {
    setLoading(true);
    // 本地缓存读取历史告警
    const localAlarm = localStorage.getItem('robotAlarmList');
    if(localAlarm){
      setAlarms(JSON.parse(localAlarm));
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    setLoading(false);
  };

  // MQTT监听机器人实时告警消息
  useEffect(() => {
    if (!mqttConnected) return;

    const unsubAlarm = mqttService.onMessage(TOPICS.ALARM_REPORT, (_topic, payload) => {
      try {
        const alarmData = JSON.parse(payload);
        const newAlarm: PatrolAlarm = {
          id: Date.now().toString(),
          robotId: alarmData.robotId || "PATROL-001",
          type: alarmData.type || "设备故障",
          description: alarmData.desc || "设备出现异常情况",
          createTime: getNowTime(),
          status: "pending"
        };

        // 追加新告警，存入本地缓存
        setAlarms(prev => {
          const newList = [newAlarm, ...prev];
          localStorage.setItem('robotAlarmList', JSON.stringify(newList));
          return newList;
        });
      } catch (e) {
        console.error("告警数据解析失败", e);
      }
    })

    return () => unsubAlarm?.();
  }, [mqttConnected]);

  // 页面初始化加载数据
  useEffect(() => {
    fetchAlarms();
  }, []);

  const getTypeColor = (type: PatrolAlarmType) => {
    switch (type) {
      case "边界越界": return "bg-red-500 text-white";
      case "障碍物阻挡": return "bg-orange-500 text-white";
      case "电量过低": return "bg-yellow-500 text-black";
      case "路径丢失": return "bg-blue-500 text-white";
      default: return "bg-gray-500 text-white";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-red-600 text-white";
      case "processing": return "bg-blue-600 text-white";
      case "resolved": return "bg-green-600 text-white";
      default: return "bg-gray-500 text-white";
    }
  };

  const getStatusText = (status: string) => {
    if (status === "pending") return "未处理";
    if (status === "processing") return "处理中";
    if (status === "resolved") return "已解决";
    return "未知";
  };

  // 一键清空告警记录
  const clearAllAlarm = () => {
    setAlarms([]);
    localStorage.removeItem('robotAlarmList');
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* 顶部导航栏 + 返回键 */}
      <header className="sticky top-0 z-30 bg-card/95 backdrop-blur-lg border-b border-border safe-top">
        <div className="flex items-center justify-between px-4 py-3">
          <button 
            onClick={() => navigate(-1)} 
            className="w-10 h-10 flex items-center justify-center"
          >
            <ChevronLeft className="h-6 w-6 text-foreground" />
          </button>
          <h1 className="text-lg font-bold text-foreground">巡逻机器人异常记录</h1>
          <div className="w-10"></div>
        </div>
      </header>

      <div className="p-4">
        <div className="rounded-xl border p-4 shadow bg-card">
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm text-muted-foreground">
              {mqttConnected ? "🔴 实时监听告警中" : "⚫ 未连接，暂停监听"}
            </span>
            <div className="flex gap-2">
              <button
                onClick={clearAllAlarm}
                className="px-3 py-1.5 rounded-md bg-destructive/10 text-destructive text-sm"
              >
                清空记录
              </button>
              <button
                onClick={fetchAlarms}
                disabled={loading}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-secondary"
              >
                <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                刷新
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
            </div>
          ) : alarms.length === 0 ? (
            <div className="py-20 text-center text-muted-foreground">
              <AlertTriangle className="mx-auto h-10 w-10 mb-2 opacity-50" />
              <p>暂无机器人异常告警记录</p>
            </div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left">异常类型</th>
                    <th className="py-3 text-left">设备编号</th>
                    <th className="py-3 text-left">异常描述</th>
                    <th className="py-3 text-left">时间</th>
                    <th className="py-3 text-left">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {alarms.map((alarm) => (
                    <tr key={alarm.id} className="border-b">
                      <td className="py-3">
                        <span className={cn("px-2 py-1 rounded text-xs", getTypeColor(alarm.type))}>
                          {alarm.type}
                        </span>
                      </td>
                      <td className="py-3 font-medium">{alarm.robotId}</td>
                      <td className="py-3">{alarm.description}</td>
                      <td className="py-3 flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {alarm.createTime}
                      </td>
                      <td className="py-3">
                        <span className={cn("px-2 py-1 rounded text-xs", getStatusColor(alarm.status))}>
                          {getStatusText(alarm.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}