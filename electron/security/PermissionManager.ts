
export type Permission =
  | "files.read"
  | "files.write"
  | "files.select"
  | "browser.open"
  | "browser.navigate"
  | "system.info"
  | "system.notifications"
  | "ai.chat"
  | "ai.memory"
  | "automation.run";

export type PermissionDecision =
  | "granted"
  | "denied"
  | "prompt";

export interface PermissionRequest {
  permission: Permission;
  requester: string;
  reason?: string;
}

export interface PermissionRecord {
  permission: Permission;
  decision: PermissionDecision;
  updatedAt: number;
}

export interface PermissionManagerOptions {
  onPermissionRequest?: (
    request: PermissionRequest
  ) => Promise<boolean>;
}

const VALID_PERMISSIONS: Permission[] = [
  "files.read",
  "files.write",
  "files.select",
  "browser.open",
  "browser.navigate",
  "system.info",
  "system.notifications",
  "ai.chat",
  "ai.memory",
  "automation.run",
];

export class PermissionManager {
  private permissions = new Map<
    Permission,
    PermissionRecord
  >();

  private options: PermissionManagerOptions;
  private initialized = false;

  constructor(options: PermissionManagerOptions = {}) {
    this.options = options;
  }

  initialize(): void {
    if (this.initialized) return;

    for (const permission of VALID_PERMISSIONS) {
      this.permissions.set(permission, {
        permission,
        decision: "denied",
        updatedAt: Date.now(),
      });
    }

    // Only basic, non-destructive permissions.
    this.permissions.set("ai.chat", {
      permission: "ai.chat",
      decision: "granted",
      updatedAt: Date.now(),
    });

    this.permissions.set("system.info", {
      permission: "system.info",
      decision: "granted",
      updatedAt: Date.now(),
    });

    this.initialized = true;
  }

  isValidPermission(
    permission: string
  ): permission is Permission {
    return VALID_PERMISSIONS.includes(
      permission as Permission
    );
  }

  getPermission(
    permission: Permission
  ): PermissionDecision {
    this.ensureInitialized();

    return (
      this.permissions.get(permission)?.decision ??
      "denied"
    );
  }

  setPermission(
    permission: Permission,
    decision: PermissionDecision
  ): void {
    this.ensureInitialized();

    if (!this.isValidPermission(permission)) {
      throw new Error(
        `Unknown permission: ${permission}`
      );
    }

    this.permissions.set(permission, {
      permission,
      decision,
      updatedAt: Date.now(),
    });
  }

  async requestPermission(
    request: PermissionRequest
  ): Promise<boolean> {
    this.ensureInitialized();

    if (!this.isValidPermission(request.permission)) {
      return false;
    }

    if (
      this.getPermission(request.permission) === "granted"
    ) {
      return true;
    }

    if (!this.options.onPermissionRequest) {
      return false;
    }

    try {
      this.setPermission(request.permission, "prompt");

      const approved =
        await this.options.onPermissionRequest(request);

      this.setPermission(
        request.permission,
        approved ? "granted" : "denied"
      );

      return approved;
    } catch (error) {
      this.setPermission(request.permission, "denied");

      console.error(
        "[AKURA Permissions] Request failed:",
        error
      );

      return false;
    }
  }

  hasPermission(permission: Permission): boolean {
    return this.getPermission(permission) === "granted";
  }

  revokePermission(permission: Permission): void {
    this.setPermission(permission, "denied");
  }

  resetPermissions(): void {
    this.ensureInitialized();

    for (const permission of VALID_PERMISSIONS) {
      this.setPermission(permission, "denied");
    }
  }

  getAllPermissions(): PermissionRecord[] {
    this.ensureInitialized();

    return Array.from(
      this.permissions.values()
    ).map((record) => ({ ...record }));
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      this.initialize();
    }
  }
}
