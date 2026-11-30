
import os from "node:os";

import { systemInfoService } from "./SystemInfoService";

import type { SystemPerformanceSnapshot } from "./types";

export class SystemMonitorService {
  getSnapshot(): SystemPerformanceSnapshot {
    const systemInfo = systemInfoService.getSystemInfo();

    return {
      cpu: systemInfo.cpu,
      memory: systemInfo.memory,
      process: systemInfo.process,
      loadAverage: os.loadavg(),
      timestamp: Date.now()
    };
  }

  getMemoryStatus() {
    const memory = systemInfoService.getMemoryInfoPublic();

    return {
      ...memory,
      status:
        memory.usagePercent >= 90
          ? "critical"
          : memory.usagePercent >= 75
            ? "warning"
            : "normal"
    } as const;
  }

  getApplicationStatus() {
    const memory = process.memoryUsage();

    return {
      status: "running" as const,
      pid: process.pid,
      uptimeSeconds: process.uptime(),
      memoryUsageBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal,
      timestamp: Date.now()
    };
  }
}

export const systemMonitorService = new SystemMonitorService();
