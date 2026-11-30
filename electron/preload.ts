import { contextBridge, ipcRenderer } from "electron";

const AKURA_API = {
  app: {
    getVersion: (): Promise<string> => ipcRenderer.invoke("app:get-version"),
    getPlatform: (): string => process.platform,
    quit: (): void => ipcRenderer.send("app:quit"),
  },
  window: {
    minimize: (): void => ipcRenderer.send("window:minimize"),
    maximize: (): void => ipcRenderer.send("window:maximize"),
    close: (): void => ipcRenderer.send("window:close"),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke("window:is-maximized"),
  },
  files: {
    selectFile: (): Promise<string | null> => ipcRenderer.invoke("files:select-file"),
    selectDirectory: (): Promise<string | null> => ipcRenderer.invoke("files:select-directory"),
  },
  ai: {
    sendMessage: (message: string, modelId?: string): Promise<unknown> => ipcRenderer.invoke("ai:send-message", message, modelId),
    getModels: (): Promise<unknown[]> => ipcRenderer.invoke("ai:get-models"),
  },
  system: {
    getInfo: (): Promise<unknown> => ipcRenderer.invoke("system:get-info"),
  },
  browser: {
    open: (url: string): Promise<{ success: boolean; url: string }> =>
      ipcRenderer.invoke("browser:open", url),
    navigate: (url: string): Promise<{ success: boolean; url: string }> =>
      ipcRenderer.invoke("browser:navigate", url),
    getPageInfo: (): Promise<{ url: string; title: string; text: string }> =>
      ipcRenderer.invoke("browser:get-page"),
    getState: (): Promise<{ isOpen: boolean; url: string | null; isLoading: boolean }> =>
      ipcRenderer.invoke("browser:get-state"),
    close: (): Promise<{ success: boolean }> =>
      ipcRenderer.invoke("browser:close"),
  },
  events: {
    on: (channel: string, callback: (data: unknown) => void): (() => void) => {
      const allowedChannels = ["ai:response", "ai:status", "system:notification"] as const;
      if (!allowedChannels.includes(channel as typeof allowedChannels[number])) {
        throw new Error(`Unauthorized IPC channel: ${channel}`);
      }
      const listener = (_event: Electron.IpcRendererEvent, data: unknown): void => callback(data);
      ipcRenderer.on(channel, listener);
      return () => ipcRenderer.removeListener(channel, listener);
    },
  },
};

contextBridge.exposeInMainWorld("akura", AKURA_API);
