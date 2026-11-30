// electron/main.ts

import {
  app,
  BrowserWindow
} from "electron";

import path from "node:path";

// IPC
import { registerIpcHandlers } from "./ipc";

// Memory
import { memoryManager } from "./memory";

// Agents
import {
  AgentCoordinator,
  agentRegistry,
  agentToolRegistry
} from "./agents";

// ---------------------------------------------
// Configuration
// ---------------------------------------------

const isDevelopment = !app.isPackaged;

const DEV_SERVER_URL = "http://127.0.0.1:5173";

// ---------------------------------------------
// Global references
// ---------------------------------------------

let mainWindow: BrowserWindow | null = null;

let agentCoordinator: AgentCoordinator | null = null;

let isQuitting = false;

// ---------------------------------------------
// Create Main Window
// ---------------------------------------------

function createWindow(): void {
  mainWindow = new BrowserWindow({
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

      webSecurity: true
    }
  });

  // Show window after it is ready
  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  // Prevent opening new windows
  mainWindow.webContents.setWindowOpenHandler(() => {
    return {
      action: "deny"
    };
  });

  // Prevent navigation to external websites
  mainWindow.webContents.on("will-navigate", (event, url) => {
    try {
      const target = new URL(url);

      const isDevNavigation =
        isDevelopment &&
        target.origin === new URL(DEV_SERVER_URL).origin;

      const isLocalFile = target.protocol === "file:";

      if (!isDevNavigation && !isLocalFile) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });

  // Load application
  if (isDevelopment) {
    void mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(
      path.join(__dirname, "../dist/index.html")
    );
  }

  // Clear reference when window is closed
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ---------------------------------------------
// Initialize Agents
// ---------------------------------------------

function initializeAgents(): void {
  agentCoordinator = new AgentCoordinator(
    agentRegistry,
    agentToolRegistry,
    {
      maxConcurrentAgents: 3,

      executor: {
        // Security integration will be added later.
        // For now, all tool operations are blocked.
        authorizeTool: async () => {
          return false;
        },

        // No sensitive operation can run without
        // a real approval interface.
        approveTool: async () => {
          return false;
        }
      }
    }
  );
}

// ---------------------------------------------
// Initialize Application Services
// ---------------------------------------------

async function initializeServices(): Promise<void> {
  // Initialize local memory storage
  await memoryManager.initialize();

  // Initialize agent system
  initializeAgents();

  // Register IPC handlers
  registerIpcHandlers();
}

// ---------------------------------------------
// Application Lifecycle
// ---------------------------------------------

app.whenReady().then(async () => {
  try {
    await initializeServices();

    createWindow();

    // macOS: recreate window when dock icon is clicked
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });

  } catch (error) {
    console.error(
      "[AKURA] Application initialization failed:",
      error
    );

    app.quit();
  }
});

// ---------------------------------------------
// Window Lifecycle
// ---------------------------------------------

app.on("window-all-closed", () => {
  // Keep application running on macOS
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// ---------------------------------------------
// Application Shutdown
// ---------------------------------------------

app.on("before-quit", () => {
  isQuitting = true;

  // Stop agent execution
  agentCoordinator?.shutdown();

  agentCoordinator = null;

  mainWindow = null;
});

// ---------------------------------------------
// Process Error Handling
// ---------------------------------------------

process.on("uncaughtException", (error) => {
  console.error(
    "[AKURA] Uncaught Exception:",
    error
  );
});

process.on("unhandledRejection", (reason) => {
  console.error(
    "[AKURA] Unhandled Promise Rejection:",
    reason
  );
});

// ---------------------------------------------
// Development Helpers
// ---------------------------------------------

if (isDevelopment) {
  console.log("[AKURA] Running in development mode");
}

console.log("[AKURA] Main process loaded");