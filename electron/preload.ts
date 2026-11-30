
import { contextBridge, ipcRenderer } from "electron";

// ==========================================
// AKURA - Secure Preload Bridge
// ==========================================

const AKURA_API = {
  // Application information
  app: {
    getVersion: (): Promise<string> =>
      ipcRenderer.invoke("app:get-version"),

    getPlatform: (): string => process.platform,

    quit: (): void =>
      ipcRenderer.send("app:quit"),
  },

  // Window controls
  window: {
    minimize: (): void =>
      ipcRenderer.send("window:minimize"),

    maximize: (): void =>
      ipcRenderer.send("window:maximize"),

    close: (): void =>
      ipcRenderer.send("window:close"),

    isMaximized: (): Promise<boolean> =>
      ipcRenderer.invoke("window:is-maximized"),
  },

  // File system operations
  files: {
    selectFile: (): Promise<string | null> =>
      ipcRenderer.invoke("files:select-file"),

    selectDirectory: (): Promise<string | null> =>
      ipcRenderer.invoke("files:select-directory"),
  },

  // AI communication
  ai: {
    sendMessage: (message: string): Promise<unknown> =>
      ipcRenderer.invoke("ai:send-message", message),

    getModels: (): Promise<unknown[]> =>
      ipcRenderer.invoke("ai:get-models"),
  },

  // System information
  system: {
    getInfo: (): Promise<unknown> =>
      ipcRenderer.invoke("system:get-info"),
  },

  // Event listeners
  events: {
    on: (
      channel: string,
      callback: (data: unknown) => void
    ): (() => void) => {
      const allowedChannels = [
        "ai:response",
        "ai:status",
        "system:notification",
      ];

      if (!allowedChannels.includes(channel)) {
        throw new Error(`Unauthorized IPC channel: ${channel}`);
      }

      const listener = (
        _event: Electron.IpcRendererEvent,
        data: unknown
      ): void => {
        callback(data);
      };

      ipcRenderer.on(channel, listener);

      return () => {
        ipcRenderer.removeListener(channel, listener);
      };
    },
  },
};

// ==========================================
// Expose Secure API
// ==========================================

contextBridge.exposeInMainWorld(
  "akura",
  browser: {
  open: (url: string) =>
    ipcRenderer.invoke("browser:open", url),

  navigate: (url: string) =>
    ipcRenderer.invoke("browser:navigate", url),

  getPageInfo: () =>
    ipcRenderer.invoke("browser:get-page"),

  getState: () =>
    ipcRenderer.invoke("browser:get-state"),

  close: () =>
    ipcRenderer.invoke("browser:close")
},
);
