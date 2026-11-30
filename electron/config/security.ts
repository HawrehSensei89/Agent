import { ENV } from "./env";

const ALLOWED_PROTOCOLS = ["https:"] as const;

const DEVELOPMENT_PROTOCOLS = ["http:", "https:"] as const;

export interface SecurityPolicy {
  allowExternalLinks: boolean;
  enableDevTools: boolean;
  maxRequestSize: number;
  allowedProtocols: readonly string[];
}

export const SECURITY_POLICY: SecurityPolicy = Object.freeze({
  allowExternalLinks: ENV.security.allowExternalLinks,

  enableDevTools: ENV.app.isDevelopment && ENV.security.enableDevTools,

  maxRequestSize: ENV.security.maxRequestSize,

  allowedProtocols: ENV.app.isDevelopment
    ? DEVELOPMENT_PROTOCOLS
    : ALLOWED_PROTOCOLS,
});

/**
 * Validate an external URL before opening it.
 */
export function isAllowedExternalURL(rawURL: string): boolean {
  if (!SECURITY_POLICY.allowExternalLinks) {
    return false;
  }

  try {
    const url = new URL(rawURL);

    if (!SECURITY_POLICY.allowedProtocols.includes(url.protocol)) {
      return false;
    }

    if (url.username || url.password) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Validate a request's serialized payload size.
 */
export function isRequestSizeAllowed(payload: unknown): boolean {
  try {
    const serialized = JSON.stringify(payload);

    if (serialized === undefined) {
      return false;
    }

    const size = new TextEncoder().encode(serialized).byteLength;

    return size <= SECURITY_POLICY.maxRequestSize;
  } catch {
    return false;
  }
}

/**
 * Check whether DevTools can be opened.
 */
export function canOpenDevTools(): boolean {
  return SECURITY_POLICY.enableDevTools;
}

/**
 * Validate an IPC channel name.
 */
const ALLOWED_IPC_CHANNELS = new Set([
  "app:get-version",
  "app:get-platform",
  "app:quit",

  "window:minimize",
  "window:maximize",
  "window:close",
  "window:is-maximized",

  "files:select-file",
  "files:select-directory",

  "ai:send-message",
  "ai:get-models",

  "system:get-info",
  "browser:open",
  "browser:navigate",
  "browser:get-page",
  "browser:get-state",
  "browser:close",
]);

export function isAllowedIPCChannel(channel: string): boolean {
  return ALLOWED_IPC_CHANNELS.has(channel);
}
