
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

export type AuditLevel =
  | "info"
  | "warning"
  | "error"
  | "critical";

export type AuditEventType =
  | "permission.granted"
  | "permission.denied"
  | "permission.revoked"
  | "access.allowed"
  | "access.denied"
  | "ipc.rejected"
  | "url.rejected"
  | "security.error"
  | "settings.changed";

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  level: AuditLevel;
  message: string;
  timestamp: string;
  source?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditLoggerOptions {
  directory?: string;
  fileName?: string;
  maxEvents?: number;
  enabled?: boolean;
}

export class AuditLogger {
  private events: AuditEvent[] = [];
  private directory: string;
  private filePath: string;
  private maxEvents: number;
  private enabled: boolean;

  constructor(options: AuditLoggerOptions = {}) {
    this.directory =
      options.directory ??
      path.join(os.homedir(), ".akura", "logs");

    this.filePath = path.join(
      this.directory,
      options.fileName ?? "security-audit.jsonl"
    );

    this.maxEvents = options.maxEvents ?? 1000;
    this.enabled = options.enabled ?? true;
  }

  async initialize(): Promise<void> {
    if (!this.enabled) return;

    await fs.mkdir(this.directory, {
      recursive: true,
    });
  }

  async log(
    type: AuditEventType,
    level: AuditLevel,
    message: string,
    options: {
      source?: string;
      metadata?: Record<string, unknown>;
    } = {}
  ): Promise<AuditEvent> {
    const event: AuditEvent = {
      id: this.createId(),
      type,
      level,
      message,
      timestamp: new Date().toISOString(),
      source: options.source,
      metadata: options.metadata,
    };

    this.events.push(event);

    if (this.events.length > this.maxEvents) {
      this.events.shift();
    }

    if (this.enabled) {
      await this.writeEvent(event);
    }

    return event;
  }

  async info(
    type: AuditEventType,
    message: string,
    source?: string
  ): Promise<AuditEvent> {
    return this.log(type, "info", message, { source });
  }

  async warning(
    type: AuditEventType,
    message: string,
    source?: string
  ): Promise<AuditEvent> {
    return this.log(type, "warning", message, { source });
  }

  async error(
    type: AuditEventType,
    message: string,
    source?: string
  ): Promise<AuditEvent> {
    return this.log(type, "error", message, { source });
  }

  async critical(
    type: AuditEventType,
    message: string,
    source?: string
  ): Promise<AuditEvent> {
    return this.log(type, "critical", message, { source });
  }

  getEvents(limit = 100): AuditEvent[] {
    return this.events
      .slice(-Math.max(0, limit))
      .reverse()
      .map((event) => ({ ...event }));
  }

  clearMemory(): void {
    this.events = [];
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private async writeEvent(
    event: AuditEvent
  ): Promise<void> {
    try {
      await fs.appendFile(
        this.filePath,
        JSON.stringify(event) + "\n",
        "utf8"
      );
    } catch (error) {
      console.error(
        "[AKURA AuditLogger] Failed to write event:",
        error
      );
    }
  }

  private createId(): string {
    return `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}
