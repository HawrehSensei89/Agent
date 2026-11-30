
import {
  PermissionManager,
  type Permission,
  type PermissionRequest,
} from "./PermissionManager";

import {
  isAllowedExternalURL,
  isRequestSizeAllowed,
  isAllowedIPCChannel,
  canOpenDevTools,
} from "../config/security";

export interface SecurityManagerOptions {
  permissions?: PermissionManager;

  onPermissionRequest?: (
    request: PermissionRequest
  ) => Promise<boolean>;
}

export interface SecurityCheckResult {
  allowed: boolean;
  reason?: string;
}

export class SecurityManager {
  private permissions: PermissionManager;
  private initialized = false;

  constructor(options: SecurityManagerOptions = {}) {
    this.permissions =
      options.permissions ??
      new PermissionManager({
        onPermissionRequest:
          options.onPermissionRequest,
      });
  }

  initialize(): void {
    if (this.initialized) return;

    this.permissions.initialize();
    this.initialized = true;

    console.log("[AKURA Security] Initialized");
  }

  hasPermission(permission: Permission): boolean {
    this.ensureInitialized();

    return this.permissions.hasPermission(permission);
  }

  async requestPermission(
    request: PermissionRequest
  ): Promise<boolean> {
    this.ensureInitialized();

    return this.permissions.requestPermission(request);
  }

  setPermission(
    permission: Permission,
    granted: boolean
  ): void {
    this.ensureInitialized();

    this.permissions.setPermission(
      permission,
      granted ? "granted" : "denied"
    );
  }

  revokePermission(permission: Permission): void {
    this.ensureInitialized();
    this.permissions.revokePermission(permission);
  }

  validateExternalURL(url: string): SecurityCheckResult {
    if (!isAllowedExternalURL(url)) {
      return {
        allowed: false,
        reason: "External URL is not allowed.",
      };
    }

    return { allowed: true };
  }

  validatePayload(payload: unknown): SecurityCheckResult {
    if (!isRequestSizeAllowed(payload)) {
      return {
        allowed: false,
        reason: "Invalid or oversized payload.",
      };
    }

    return { allowed: true };
  }

  validateIPCChannel(channel: string): SecurityCheckResult {
    if (!isAllowedIPCChannel(channel)) {
      return {
        allowed: false,
        reason: "IPC channel is not allowed.",
      };
    }

    return { allowed: true };
  }

  validateIPCRequest(
    channel: string,
    payload?: unknown
  ): SecurityCheckResult {
    const channelResult =
      this.validateIPCChannel(channel);

    if (!channelResult.allowed) {
      return channelResult;
    }

    if (payload !== undefined) {
      const payloadResult =
        this.validatePayload(payload);

      if (!payloadResult.allowed) {
        return payloadResult;
      }
    }

    return { allowed: true };
  }

  authorize(permission: Permission): SecurityCheckResult {
    this.ensureInitialized();

    if (!this.permissions.hasPermission(permission)) {
      return {
        allowed: false,
        reason: `Missing permission: ${permission}`,
      };
    }

    return { allowed: true };
  }

  canOpenDevTools(): boolean {
    return canOpenDevTools();
  }

  getPermissions() {
    this.ensureInitialized();

    return this.permissions.getAllPermissions();
  }

  resetPermissions(): void {
    this.ensureInitialized();
    this.permissions.resetPermissions();
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      this.initialize();
    }
  }
}
