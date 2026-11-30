import {
  BrowserWindow
} from "electron";

import {
  BrowserPageInfo,
  BrowserState
} from "./types";

import {
  BrowserPolicy
} from "./BrowserPolicy";

export class BrowserSessionManager {
  private browserWindow: BrowserWindow | null = null;

  private isLoading = false;

  async open(url: string): Promise<void> {
    const validatedUrl = BrowserPolicy.validateUrl(url);

    if (this.browserWindow && !this.browserWindow.isDestroyed()) {
      this.browserWindow.show();
      await this.navigate(validatedUrl.href);
      return;
    }

    const window = new BrowserWindow({
      width: 1200,
      height: 800,

      minWidth: 800,
      minHeight: 600,

      title: "AKURA Browser",

      autoHideMenuBar: true,

      show: false,

      backgroundColor: "#111111",

      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    });

    this.browserWindow = window;

    window.once("ready-to-show", () => {
      if (!window.isDestroyed()) {
        window.show();
      }
    });

    window.webContents.setWindowOpenHandler(() => ({
      action: "deny"
    }));

    const validateNavigation = (
      event: Electron.Event,
      targetUrl: string
    ) => {
      try {
        BrowserPolicy.validateUrl(targetUrl);
      } catch {
        event.preventDefault();
      }
    };

    window.webContents.on(
      "will-navigate",
      validateNavigation
    );

    window.webContents.on(
      "will-redirect",
      validateNavigation
    );

    window.webContents.on("did-start-loading", () => {
      this.isLoading = true;
    });

    window.webContents.on("did-stop-loading", () => {
      this.isLoading = false;
    });

    window.on("closed", () => {
      if (this.browserWindow === window) {
        this.browserWindow = null;
      }

      this.isLoading = false;
    });

    try {
      this.isLoading = true;
      await window.loadURL(validatedUrl.href);
    } catch (error) {
      this.close();
      throw error;
    } finally {
      this.isLoading = false;
    }
  }

  async navigate(url: string): Promise<void> {
    const validatedUrl = BrowserPolicy.validateUrl(url);

    const window = this.browserWindow;

    if (!window || window.isDestroyed()) {
      throw new Error("Browser window is not open.");
    }

    this.isLoading = true;

    try {
      await window.loadURL(validatedUrl.href);
    } finally {
      this.isLoading = false;
    }
  }

  async getPageInfo(): Promise<BrowserPageInfo> {
    const window = this.browserWindow;

    if (!window || window.isDestroyed()) {
      throw new Error("Browser window is not open.");
    }

    if (this.isLoading) {
      throw new Error("The page is still loading.");
    }

    const result = await window.webContents.executeJavaScript(
      `(() => {
        return {
          url: window.location.href,
          title: document.title || "",
          text: document.body
            ? document.body.innerText.slice(0, 12000)
            : ""
        };
      })()`,
      true
    );

    return {
      url: String(result.url ?? ""),
      title: String(result.title ?? ""),
      text: String(result.text ?? "")
    };
  }

  getState(): BrowserState {
    const window = this.browserWindow;

    if (!window || window.isDestroyed()) {
      return {
        isOpen: false,
        url: null,
        isLoading: false
      };
    }

    return {
      isOpen: true,
      url: window.webContents.getURL() || null,
      isLoading: this.isLoading
    };
  }

  close(): void {
    const window = this.browserWindow;

    if (window && !window.isDestroyed()) {
      window.close();
    }

    this.browserWindow = null;
    this.isLoading = false;
  }
}