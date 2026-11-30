import {
  BrowserSessionManager
} from "./BrowserSessionManager";

import {
  BrowserPageInfo,
  BrowserState,
  BrowserNavigationResult
} from "./types";

export class BrowserService {
  private session = new BrowserSessionManager();

  async open(url: string): Promise<BrowserNavigationResult> {
    await this.session.open(url);

    return {
      success: true,
      url: this.session.getState().url ?? url
    };
  }

  async navigate(url: string): Promise<BrowserNavigationResult> {
    await this.session.navigate(url);

    return {
      success: true,
      url: this.session.getState().url ?? url
    };
  }

  async getPageInfo(): Promise<BrowserPageInfo> {
    return this.session.getPageInfo();
  }

  getState(): BrowserState {
    return this.session.getState();
  }

  close(): void {
    this.session.close();
  }
}

export const browserService = new BrowserService();