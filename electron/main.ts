import { app, BrowserWindow } from "electron";
import path from "node:path";

import { registerIpcHandlers } from "./ipc";
import { memoryManager } from "./memory";
import { AIService } from "./ai/AIService";
import { AgentCoordinator, agentRegistry, agentToolRegistry } from "./Agents";
import { browserService } from "./browser";

const isDevelopment = !app.isPackaged;
const DEV_SERVER_URL = "http://127.0.0.1:5173";

let mainWindow: BrowserWindow | null = null;
let agentCoordinator: AgentCoordinator | null = null;
const aiService = new AIService();

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    show: false,
    backgroundColor: "#0b0b0f",
    title: "AKURA",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow = window;

  window.once("ready-to-show", () => {
    if (!window.isDestroyed()) window.show();
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  window.webContents.on("will-navigate", (event, targetUrl) => {
    try {
      const target = new URL(targetUrl);
      const devOrigin = new URL(DEV_SERVER_URL).origin;
      const allowed = isDevelopment && target.origin === devOrigin;
      if (!allowed) event.preventDefault();
    } catch {
      event.preventDefault();
    }
  });

  const loadPromise = isDevelopment
    ? window.loadURL(DEV_SERVER_URL)
    : window.loadFile(path.join(__dirname, "../dist/index.html"));

  void loadPromise.catch((error) => {
    console.error("[AKURA] Failed to load renderer:", error);
  });

  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });
}

function initializeAgents(): void {
  agentCoordinator = new AgentCoordinator(agentRegistry, agentToolRegistry, {
    maxConcurrentAgents: 3,
    executor: {
      authorizeTool: async () => false,
      approveTool: async () => false,
    },
  });
}

async function initializeServices(): Promise<void> {
  await memoryManager.initialize();
  await aiService.initialize();
  initializeAgents();
  registerIpcHandlers({ aiService });
}

app.whenReady().then(async () => {
  try {
    await initializeServices();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  } catch (error) {
    console.error("[AKURA] Application initialization failed:", error);
    app.quit();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  agentCoordinator?.shutdown();
  agentCoordinator = null;
  browserService.close();
  void aiService.dispose();
  mainWindow = null;
});

process.on("uncaughtException", (error) => {
  console.error("[AKURA] Uncaught exception:", error);
});

process.on("unhandledRejection", (reason) => {
  console.error("[AKURA] Unhandled rejection:", reason);
});

if (isDevelopment) console.info("[AKURA] Development mode");
