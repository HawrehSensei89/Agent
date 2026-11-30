
import os from "node:os";
import { app } from "electron";

import type {
  CPUInfo,
  MemoryInfo,
  ProcessInfo,
  SystemInfo
} from "./types";

export class SystemInfoService {
  private getCPUInfo(): CPUInfo {
    const cpus = os.cpus();
    const mainCPU = cpus[0];

    return {
      model: mainCPU?.model ?? "Unknown CPU",
      cores: cpus.length,
      speedMHz: mainCPU?.speed ?? 0
    };
  }

  private getMemoryInfo(): MemoryInfo {
    const totalBytes = os.totalmem();
    const freeBytes = os.freemem();
    const usedBytes = totalBytes - freeBytes;

    return {
      totalBytes,
      freeBytes,
      usedBytes,
      usagePercent:
        totalBytes > 0
          ? Number(((usedBytes / totalBytes) * 100).toFixed(2))
          : 0
    };
  }

  private getProcessInfo(): ProcessInfo {
    const memory = process.memoryUsage();

    return {
      pid: process.pid,
      uptimeSeconds: process.uptime(),
      memoryUsageBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal
    };
  }

  getSystemInfo(): SystemInfo {
    return {
      appVersion: app.getVersion(),
      platform: process.platform,
      architecture: process.arch,
      operatingSystem: `${os.type()} ${os.release()}`,
      hostname: os.hostname(),
      cpu: this.getCPUInfo(),
      memory: this.getMemoryInfo(),
      uptimeSeconds: os.uptime(),
      process: this.getProcessInfo()
    };
  }

  getPlatform(): NodeJS.Platform {
    return process.platform;
  }

  getArchitecture(): string {
    return process.arch;
  }

  getCPUInfoPublic(): CPUInfo {
    return this.getCPUInfo();
  }

  getMemoryInfoPublic(): MemoryInfo {
    return this.getMemoryInfo();
  }
}

export const systemInfoService = new SystemInfoService();
