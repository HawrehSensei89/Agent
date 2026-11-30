
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  IpcMainEvent,
  IpcMainInvokeEvent,
} from "electron";

import os from "node:os";
import { memoryManager } from "./memory";
import type { MemoryCategory } from "./memory/types";

import {
  registerBrowserIpcHandlers
} from "./browser";

// ==========================================
// AKURA - IPC Communication Manager
// ==========================================

interface AIService {
  sendMessage(message: string, modelId?: string): Promise<unknown>;
  getModels(): Promise<AIModel[]>;
}

interface IPCOptions {
  aiService?: AIService;
}

// ==========================================
// Security
// ==========================================

function getSenderWindow(
  event: IpcMainEvent | IpcMainInvokeEvent
): BrowserWindow {
  const window = BrowserWindow.fromWebContents(
    event.sender
  );

  if (!window || window.isDestroyed()) {
    throw new Error("Unauthorized IPC sender.");
  }

  return window;
}

// ==========================================
// Register IPC Handlers
// ==========================================

export function registerIpcHandlers(
  options: IPCOptions = {}
): void {
  const aiService = options.aiService;

  // ========================================
  // Application
  // ========================================

  ipcMain.handle("app:get-version", (event) => {
    getSenderWindow(event);
    return app.getVersion();
  });

  ipcMain.on("app:quit", (event) => {
    getSenderWindow(event);
    app.quit();
  });

  // ========================================
  // Window Controls
  // ========================================

  ipcMain.on("window:minimize", (event) => {
    const window = getSenderWindow(event);
    window.minimize();
  });

  ipcMain.on("window:maximize", (event) => {
    const window = getSenderWindow(event);

    if (window.isMaximized()) {
      window.unmaximize();
    } else {
      window.maximize();
    }
  });

  ipcMain.on("window:close", (event) => {
    const window = getSenderWindow(event);
    window.close();
  });

  ipcMain.handle("window:is-maximized", (event) => {
    const window = getSenderWindow(event);
    return window.isMaximized();
  });

  
  // ========================================
  // File System Dialogs
  // ========================================

  ipcMain.handle("files:select-file", async (event) => {
    const window = getSenderWindow(event);

    const result = await dialog.showOpenDialog(window, {
      title: "Select a file",
      properties: ["openFile"],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle(
    "files:select-directory",
    async (event) => {
      const window = getSenderWindow(event);

      const result = await dialog.showOpenDialog(window, {
        title: "Select a directory",
        properties: ["openDirectory"],
      });

      if (
        result.canceled ||
        result.filePaths.length === 0
      ) {
        return null;
      }

      return result.filePaths[0];
    }
  );

  // ========================================
  // AI Engine
  // ========================================

  ipcMain.handle(
    "ai:send-message",
    async (event, message: unknown, modelId?: unknown) => {
      getSenderWindow(event);

      if (
        typeof message !== "string" ||
        message.trim().length === 0 ||
        message.length > 20000
      ) {
        throw new Error("Invalid AI message.");
      }

      if (!aiService) {
        throw new Error(
          "AI engine has not been configured."
        );
      }

      if (modelId !== undefined && (typeof modelId !== "string" || modelId.length > 200)) {
        throw new Error("Invalid AI model identifier.");
      }

      return aiService.sendMessage(message, modelId as string | undefined);
    }
  );

  ipcMain.handle("ai:get-models", (event) => {
    getSenderWindow(event);

    if (!aiService) {
      return [];
    }

    return aiService.getModels();
  });

  // ========================================
  // System Information
  // ========================================

  ipcMain.handle("system:get-info", (event) => {
    getSenderWindow(event);

    return {
      platform: process.platform,
      architecture: os.arch(),
      release: os.release(),
      appVersion: app.getVersion(),
    };
  });

  console.log("[AKURA] IPC handlers registered.");

  registerBrowserIpcHandlers();
}
