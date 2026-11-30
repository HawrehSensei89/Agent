
export type MemoryCategory =
  | "personal"
  | "preference"
  | "project"
  | "learning"
  | "work"
  | "general";

export type MemorySource =
  | "manual"
  | "conversation"
  | "imported";

export interface Memory {
  id: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  source: MemorySource;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  expiresAt?: number;
}

export interface CreateMemoryInput {
  content: string;
  category?: MemoryCategory;
  tags?: string[];
  source?: MemorySource;
  pinned?: boolean;
  expiresAt?: number;
}

export interface UpdateMemoryInput {
  content?: string;
  category?: MemoryCategory;
  tags?: string[];
  pinned?: boolean;
  expiresAt?: number | null;
}

export interface MemorySearchOptions {
  query: string;
  category?: MemoryCategory;
  limit?: number;
  includeExpired?: boolean;
}

export interface MemorySearchResult {
  memory: Memory;
  score: number;
}

export interface MemoryDatabase {
  version: 1;
  enabled: boolean;
  memories: Memory[];
  updatedAt: number;
}

export interface MemoryManagerOptions {
  allowConversationMemory?: boolean;
  maxMemories?: number;
  maxContentLength?: number;
}
