/// <reference types="vite/client" />

export {};

declare global {
  interface Window {
    akura: AkuraAPI;
  }

  interface AkuraAPI {
    app: {
      getVersion(): Promise<string>;
      getPlatform(): string;
      quit(): void;
    };
    window: {
      minimize(): void;
      maximize(): void;
      close(): void;
      isMaximized(): Promise<boolean>;
    };
    files: {
      selectFile(): Promise<string | null>;
      selectDirectory(): Promise<string | null>;
    };
    ai: {
      sendMessage(message: string, modelId?: string): Promise<AIResponse>;
      getModels(): Promise<AIModel[]>;
    };
    system: {
      getInfo(): Promise<SystemInfo>;
    };
    browser: {
      open(url: string): Promise<{ success: boolean; url: string }>;
      navigate(url: string): Promise<{ success: boolean; url: string }>;
      getPageInfo(): Promise<{ url: string; title: string; text: string }>;
      getState(): Promise<{ isOpen: boolean; url: string | null; isLoading: boolean }>;
      close(): Promise<{ success: boolean }>;
    };
    events: {
      on(channel: AkuraEventChannel, callback: (data: unknown) => void): () => void;
    };
  }

  interface AIModel {
    id: string;
    name: string;
    provider: string;
    type: "cloud" | "local";
    available: boolean;
  }

  interface AIResponse {
    success: boolean;
    content: string;
    provider?: string;
    model?: string;
    error?: string;
  }

  type MemoryCategory = "personal" | "preference" | "project" | "learning" | "work" | "general";
  interface MemoryItem {
    id: string; content: string; category: MemoryCategory; tags: string[];
    source: "manual" | "conversation" | "imported"; pinned: boolean;
    createdAt: number; updatedAt: number; expiresAt?: number;
  }
  interface MemorySearchItem { memory: MemoryItem; score: number; }

  interface SystemInfo {
    appVersion: string;
    platform: string;
    architecture: string;
    release: string;
    operatingSystem: string;
    hostname: string;
    cpu: { model: string; cores: number; speedMHz: number };
    memory: { totalBytes: number; freeBytes: number; usedBytes: number; usagePercent: number };
    uptimeSeconds: number;
    process: { pid: number; uptimeSeconds: number; memoryUsageBytes: number; heapUsedBytes: number; heapTotalBytes: number };
  }

  type AkuraEventChannel = "ai:response" | "ai:status" | "system:notification";
}
