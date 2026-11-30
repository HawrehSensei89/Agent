
/// <reference types="vite/client" />

// ==========================================
// AKURA - Global Type Definitions
// ==========================================

export {};

declare global {
  interface Window {
    akura: AkuraAPI;
  }

  interface AkuraAPI {
    // Application
    app: {
      getVersion(): Promise<string>;
      getPlatform(): string;
      quit(): void;
    };

    // Window Controls
    window: {
      minimize(): void;
      maximize(): void;
      close(): void;
      isMaximized(): Promise<boolean>;
    };

    // File System
    files: {
      selectFile(): Promise<string | null>;
      selectDirectory(): Promise<string | null>;
    };

    // AI Engine
    ai: {
      sendMessage(message: string): Promise<unknown>;
      getModels(): Promise<AIModel[]>;
    };

    // System Information
    system: {
      getInfo(): Promise<SystemInfo>;
    };

    // Event System
    events: {
      on(
        channel: AkuraEventChannel,
        callback: (data: unknown) => void
      ): () => void;
    };
  }

  // ==========================================
  // AI Types
  // ==========================================

  interface AIModel {
    id: string;
    name: string;
    provider: string;
    type: "cloud" | "local";
    available: boolean;
  }

  interface AIResponse {
    id: string;
    content: string;
    model: string;
    provider: string;
    timestamp: number;
  }

  interface AIRequest {
    message: string;
    model?: string;
    conversationId?: string;
  }

  // ==========================================
  // System Types
  // ==========================================

  interface SystemInfo {
    platform: string;
    architecture: string;
    release: string;
    appVersion: string;
  }

  // ==========================================
  // Event Types
  // ==========================================

  type AkuraEventChannel =
    | "ai:response"
    | "ai:status"
    | "system:notification";
}
