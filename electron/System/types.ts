
export interface CPUInfo {
  model: string;
  cores: number;
  speedMHz: number;
}

export interface MemoryInfo {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  usagePercent: number;
}

export interface ProcessInfo {
  pid: number;
  uptimeSeconds: number;
  memoryUsageBytes: number;
  heapUsedBytes: number;
  heapTotalBytes: number;
}

export interface SystemInfo {
  appVersion: string;
  platform: NodeJS.Platform;
  architecture: string;
  operatingSystem: string;
  hostname: string;
  cpu: CPUInfo;
  memory: MemoryInfo;
  uptimeSeconds: number;
  process: ProcessInfo;
}

export interface SystemPerformanceSnapshot {
  cpu: CPUInfo;
  memory: MemoryInfo;
  process: ProcessInfo;
  loadAverage: number[];
  timestamp: number;
}
