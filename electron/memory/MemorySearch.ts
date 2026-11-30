
import type {
  Memory,
  MemorySearchOptions,
  MemorySearchResult
} from "./types";

function normalize(value: string): string {
  return value
    .normalize("NFC")
    .toLocaleLowerCase()
    .trim();
}

function tokenize(value: string): string[] {
  return normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];
}

export class MemorySearch {
  search(
    memories: Memory[],
    options: MemorySearchOptions
  ): MemorySearchResult[] {
    const query = normalize(options.query);

    if (!query) return [];

    const queryTokens = [...new Set(tokenize(query))];

    if (queryTokens.length === 0) return [];

    const now = Date.now();
    const limit = Math.max(1, Math.min(options.limit ?? 10, 100));

    const results: MemorySearchResult[] = [];

    for (const memory of memories) {
      if (
        options.category &&
        memory.category !== options.category
      ) {
        continue;
      }

      if (
        !options.includeExpired &&
        memory.expiresAt !== undefined &&
        memory.expiresAt <= now
      ) {
        continue;
      }

      const content = normalize(memory.content);
      const tags = memory.tags.map(normalize);
      const category = normalize(memory.category);

      let score = 0;

      if (content.includes(query)) {
        score += 10;
      }

      for (const token of queryTokens) {
        if (content.includes(token)) {
          score += 3;
        }

        if (tags.some((tag) => tag.includes(token))) {
          score += 5;
        }

        if (category.includes(token)) {
          score += 1;
        }
      }

      if (memory.pinned && score > 0) {
        score += 2;
      }

      if (score > 0) {
        results.push({
          memory,
          score
        });
      }
    }

    return results
      .sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }

        return b.memory.updatedAt - a.memory.updatedAt;
      })
      .slice(0, limit);
  }
}

export const memorySearch = new MemorySearch();
