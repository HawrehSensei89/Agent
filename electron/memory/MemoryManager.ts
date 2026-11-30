
import { randomUUID } from "node:crypto";

import { memoryStore } from "./MemoryStore";
import { memorySearch } from "./MemorySearch";

import type {
  CreateMemoryInput,
  Memory,
  MemoryCategory,
  MemoryManagerOptions,
  MemorySearchOptions,
  MemorySearchResult,
  UpdateMemoryInput
} from "./types";

const VALID_CATEGORIES: MemoryCategory[] = [
  "personal",
  "preference",
  "project",
  "learning",
  "work",
  "general"
];

export class MemoryManager {
  private initialized = false;

  private operationQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly options: MemoryManagerOptions = {}
  ) {}

  async initialize(): Promise<void> {
    if (this.initialized) return;

    await memoryStore.initialize();
    this.initialized = true;
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error("MemoryManager is not initialized.");
    }
  }

  private async mutate<T>(
    operation: () => Promise<T>
  ): Promise<T> {
    const result = this.operationQueue.then(operation);

    this.operationQueue = result.then(
      () => undefined,
      () => undefined
    );

    return result;
  }

  private validateCategory(
    category: MemoryCategory
  ): void {
    if (!VALID_CATEGORIES.includes(category)) {
      throw new Error("Invalid memory category.");
    }
  }

  private sanitizeContent(content: string): string {
    if (typeof content !== "string") {
      throw new Error("Memory content must be a string.");
    }

    const sanitized = content
      .normalize("NFC")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim();

    const maxLength = Math.max(
      100,
      this.options.maxContentLength ?? 5000
    );

    if (!sanitized) {
      throw new Error("Memory content cannot be empty.");
    }

    if (sanitized.length > maxLength) {
      throw new Error(
        `Memory content exceeds ${maxLength} characters.`
      );
    }

    return sanitized;
  }

  private sanitizeTags(tags: string[] = []): string[] {
    if (!Array.isArray(tags)) {
      throw new Error("Memory tags must be an array.");
    }

    return [
      ...new Set(
        tags
          .filter((tag): tag is string => typeof tag === "string")
          .map((tag) => tag.normalize("NFC").trim().slice(0, 40))
          .filter(Boolean)
      )
    ].slice(0, 20);
  }

  async createMemory(
    input: CreateMemoryInput
  ): Promise<Memory> {
    this.ensureInitialized();

    return this.mutate(async () => {
      const enabled = await memoryStore.isEnabled();

      if (!enabled) {
        throw new Error("Memory system is disabled.");
      }

      const source = input.source ?? "manual";

      if (
        source === "conversation" &&
        !this.options.allowConversationMemory
      ) {
        throw new Error(
          "Conversation memory storage is not enabled."
        );
      }

      const category = input.category ?? "general";

      this.validateCategory(category);

      if (
        input.expiresAt !== undefined &&
        (!Number.isFinite(input.expiresAt) ||
          input.expiresAt <= Date.now())
      ) {
        throw new Error("Expiration date must be in the future.");
      }

      const memories = await memoryStore.getMemories();

      const maxMemories = Math.max(
        1,
        this.options.maxMemories ?? 1000
      );

      if (memories.length >= maxMemories) {
        throw new Error("Memory storage limit reached.");
      }

      const now = Date.now();

      const memory: Memory = {
        id: randomUUID(),
        content: this.sanitizeContent(input.content),
        category,
        tags: this.sanitizeTags(input.tags),
        source,
        pinned: input.pinned ?? false,
        createdAt: now,
        updatedAt: now,
        expiresAt: input.expiresAt
      };

      await memoryStore.saveMemories([
        ...memories,
        memory
      ]);

      return memory;
    });
  }

  async getMemory(id: string): Promise<Memory | undefined> {
    this.ensureInitialized();

    const memories = await memoryStore.getMemories();

    return memories.find((memory) => memory.id === id);
  }

  async getAllMemories(): Promise<Memory[]> {
    this.ensureInitialized();

    return memoryStore.getMemories();
  }

  async updateMemory(
    id: string,
    updates: UpdateMemoryInput
  ): Promise<Memory> {
    this.ensureInitialized();

    return this.mutate(async () => {
      const memories = await memoryStore.getMemories();
      const index = memories.findIndex(
        (memory) => memory.id === id
      );

      if (index === -1) {
        throw new Error("Memory not found.");
      }

      const current = memories[index];

      if (updates.category) {
        this.validateCategory(updates.category);
      }

      if (updates.expiresAt !== undefined &&
          updates.expiresAt !== null &&
          (!Number.isFinite(updates.expiresAt) ||
            updates.expiresAt <= Date.now())) {
        throw new Error("Expiration date must be in the future.");
      }

      const updated: Memory = {
        ...current,
        content:
          updates.content !== undefined
            ? this.sanitizeContent(updates.content)
            : current.content,
        category: updates.category ?? current.category,
        tags:
          updates.tags !== undefined
            ? this.sanitizeTags(updates.tags)
            : current.tags,
        pinned: updates.pinned ?? current.pinned,
        expiresAt:
          updates.expiresAt === null
            ? undefined
            : updates.expiresAt ?? current.expiresAt,
        updatedAt: Date.now()
      };

      memories[index] = updated;

      await memoryStore.saveMemories(memories);

      return updated;
    });
  }

  async deleteMemory(id: string): Promise<boolean> {
    this.ensureInitialized();

    return this.mutate(async () => {
      const memories = await memoryStore.getMemories();
      const filtered = memories.filter(
        (memory) => memory.id !== id
      );

      if (filtered.length === memories.length) {
        return false;
      }

      await memoryStore.saveMemories(filtered);

      return true;
    });
  }

  async clearMemories(): Promise<void> {
    this.ensureInitialized();

    await this.mutate(async () => {
      await memoryStore.clear();
    });
  }

  async searchMemories(
    options: MemorySearchOptions
  ): Promise<MemorySearchResult[]> {
    this.ensureInitialized();

    const enabled = await memoryStore.isEnabled();

    if (!enabled) return [];

    const memories = await memoryStore.getMemories();

    return memorySearch.search(memories, options);
  }

  async setEnabled(enabled: boolean): Promise<void> {
    this.ensureInitialized();

    await this.mutate(async () => {
      await memoryStore.setEnabled(enabled);
    });
  }

  async isEnabled(): Promise<boolean> {
    this.ensureInitialized();

    return memoryStore.isEnabled();
  }

  async removeExpiredMemories(): Promise<number> {
    this.ensureInitialized();

    return this.mutate(async () => {
      const memories = await memoryStore.getMemories();
      const now = Date.now();

      const active = memories.filter(
        (memory) =>
          memory.expiresAt === undefined ||
          memory.expiresAt > now
      );

      const removedCount = memories.length - active.length;

      if (removedCount > 0) {
        await memoryStore.saveMemories(active);
      }

      return removedCount;
    });
  }
}

export const memoryManager = new MemoryManager();
