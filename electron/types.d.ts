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

  interface SystemInfo {
    platform: string;
    architecture: string;
    release: string;
    appVersion: string;
  }

  type AkuraEventChannel = "ai:response" | "ai:status" | "system:notification";
}
