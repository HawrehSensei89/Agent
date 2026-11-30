export interface BrowserPageInfo {
  url: string;
  title: string;
  text: string;
}

export interface BrowserState {
  isOpen: boolean;
  url: string | null;
  isLoading: boolean;
}

export interface BrowserOpenOptions {
  url: string;
}

export interface BrowserNavigationResult {
  success: boolean;
  url: string;
}