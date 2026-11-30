
import { app } from "electron";
import fs from "node:fs/promises";
import path from "node:path";

import type {
  Memory,
  MemoryDatabase
} from "./types";

const EMPTY_DATABASE: MemoryDatabase = {
  version: 1,
  enabled: true,
  memories: [],
  updatedAt: Date.now()
};

export class MemoryStore {
  private databasePath: string | null = null;
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;

    if (!app.isReady()) {
      throw new Error(
        "Electron app must be ready before initializing MemoryStore."
      );
    }

    const directory = path.join(
      app.getPath("userData"),
      "memory"
    );

    await fs.mkdir(directory, {
      recursive: true,
      mode: 0o700
    });

    this.databasePath = path.join(
      directory,
      "memories.json"
    );

    try {
      await fs.access(this.databasePath);
    } catch {
      await this.writeDatabase(EMPTY_DATABASE);
    }

    this.initialized = true;
  }

  private ensureInitialized(): string {
    if (!this.initialized || !this.databasePath) {
      throw new Error("MemoryStore is not initialized.");
    }

    return this.databasePath;
  }

  private isValidDatabase(
    value: unknown
  ): value is MemoryDatabase {
    if (!value || typeof value !== "object") {
      return false;
    }

    const database = value as Record<string, unknown>;

    if (
      database.version !== 1 ||
      typeof database.enabled !== "boolean" ||
      !Array.isArray(database.memories) ||
      typeof database.updatedAt !== "number"
    ) {
      return false;
    }

    return database.memories.every((item) => {
      if (!item || typeof item !== "object") {
        return false;
      }

      const memory = item as Record<string, unknown>;

      return (
        typeof memory.id === "string" &&
        typeof memory.content === "string" &&
        typeof memory.category === "string" &&
        Array.isArray(memory.tags) &&
        memory.tags.every((tag) => typeof tag === "string") &&
        typeof memory.source === "string" &&
        typeof memory.pinned === "boolean" &&
        typeof memory.createdAt === "number" &&
        typeof memory.updatedAt === "number"
      );
    });
  }

  async readDatabase(): Promise<MemoryDatabase> {
    const filePath = this.ensureInitialized();

    try {
      const raw = await fs.readFile(filePath, "utf-8");
      const parsed: unknown = JSON.parse(raw);

      if (!this.isValidDatabase(parsed)) {
        throw new Error("Invalid memory database format.");
      }

      return parsed;
    } catch (error) {
      if (
        error instanceof SyntaxError ||
        (error instanceof Error &&
          error.message === "Invalid memory database format.")
      ) {
        throw new Error(
          "Memory database is corrupted. Original data was preserved."
        );
      }

      throw error;
    }
  }

  async writeDatabase(
    database: MemoryDatabase
  ): Promise<void> {
    const filePath = this.databasePath;

    if (!filePath && !app.isReady()) {
      throw new Error("Electron app is not ready.");
    }

    const targetPath =
      filePath ??
      path.join(
        app.getPath("userData"),
        "memory",
        "memories.json"
      );

    await fs.mkdir(path.dirname(targetPath), {
      recursive: true,
      mode: 0o700
    });

    const temporaryPath = `${targetPath}.${process.pid}.tmp`;

    const updatedDatabase: MemoryDatabase = {
      ...database,
      updatedAt: Date.now()
    };

    try {
      await fs.writeFile(
        temporaryPath,
        JSON.stringify(updatedDatabase, null, 2),
        {
          encoding: "utf-8",
          mode: 0o600
        }
      );

      await fs.rename(temporaryPath, targetPath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  async getMemories(): Promise<Memory[]> {
    const database = await this.readDatabase();
    return database.memories;
  }

  async saveMemories(memories: Memory[]): Promise<void> {
    const database = await this.readDatabase();

    await this.writeDatabase({
      ...database,
      memories
    });
  }

  async isEnabled(): Promise<boolean> {
    const database = await this.readDatabase();
    return database.enabled;
  }

  async setEnabled(enabled: boolean): Promise<void> {
    const database = await this.readDatabase();

    await this.writeDatabase({
      ...database,
      enabled
    });
  }

  async clear(): Promise<void> {
    const database = await this.readDatabase();

    await this.writeDatabase({
      ...database,
      memories: []
    });
  }
}

export const memoryStore = new MemoryStore();
