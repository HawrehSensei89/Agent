import {
  ipcMain,
  BrowserWindow,
  IpcMainInvokeEvent
} from "electron";

import {
  browserService
} from "./BrowserService";

function validateSender(event: IpcMainInvokeEvent): void {
  const senderWindow = BrowserWindow.fromWebContents(
    event.sender
  );

  if (!senderWindow) {
    throw new Error("Unauthorized IPC sender.");
  }
}

export function registerBrowserIpcHandlers(): void {
  ipcMain.handle(
    "browser:open",
    async (event, url: string) => {
      validateSender(event);

      return browserService.open(url);
    }
  );

  ipcMain.handle(
    "browser:navigate",
    async (event, url: string) => {
      validateSender(event);

      return browserService.navigate(url);
    }
  );

  ipcMain.handle(
    "browser:get-page",
    async (event) => {
      validateSender(event);

      return browserService.getPageInfo();
    }
  );

  ipcMain.handle(
    "browser:get-state",
    async (event) => {
      validateSender(event);

      return browserService.getState();
    }
  );

  ipcMain.handle(
    "browser:close",
    async (event) => {
      validateSender(event);

      browserService.close();

      return {
        success: true
      };
    }
  );
}