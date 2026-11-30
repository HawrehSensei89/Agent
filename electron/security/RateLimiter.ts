
export interface RateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  blockDurationMs?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface ClientRecord {
  timestamps: number[];
  blockedUntil: number;
}

export class RateLimiter {
  private clients = new Map<string, ClientRecord>();

  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly blockDurationMs: number;

  constructor(options: RateLimiterOptions) {
    if (
      !Number.isInteger(options.maxRequests) ||
      options.maxRequests <= 0
    ) {
      throw new Error(
        "maxRequests must be a positive integer."
      );
    }

    if (
      !Number.isFinite(options.windowMs) ||
      options.windowMs <= 0
    ) {
      throw new Error(
        "windowMs must be a positive number."
      );
    }

    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.blockDurationMs =
      options.blockDurationMs ?? 0;
  }

  /**
   * Check and consume one request for a client.
   */
  check(clientId: string): RateLimitResult {
    if (!clientId.trim()) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: 0,
        limit: this.maxRequests,
      };
    }

    const now = Date.now();

    let record = this.clients.get(clientId);

    if (!record) {
      record = {
        timestamps: [],
        blockedUntil: 0,
      };

      this.clients.set(clientId, record);
    }

    // Check an active temporary block.
    if (record.blockedUntil > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: record.blockedUntil - now,
        limit: this.maxRequests,
      };
    }

    // Remove expired requests.
    record.timestamps = record.timestamps.filter(
      (timestamp) => now - timestamp < this.windowMs
    );

    // Block when the request limit has been reached.
    if (record.timestamps.length >= this.maxRequests) {
      if (this.blockDurationMs > 0) {
        record.blockedUntil =
          now + this.blockDurationMs;
      }

      const oldest = record.timestamps[0];

      const retryAfterMs = Math.max(
        0,
        this.windowMs - (now - oldest)
      );

      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(
          retryAfterMs,
          record.blockedUntil - now
        ),
        limit: this.maxRequests,
      };
    }

    // Consume one request.
    record.timestamps.push(now);

    return {
      allowed: true,
      remaining:
        this.maxRequests - record.timestamps.length,
      retryAfterMs: 0,
      limit: this.maxRequests,
    };
  }

  /**
   * Check without consuming a request.
   */
  peek(clientId: string): RateLimitResult {
    const now = Date.now();
    const record = this.clients.get(clientId);

    if (!record) {
      return {
        allowed: true,
        remaining: this.maxRequests,
        retryAfterMs: 0,
        limit: this.maxRequests,
      };
    }

    if (record.blockedUntil > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: record.blockedUntil - now,
        limit: this.maxRequests,
      };
    }

    const activeRequests = record.timestamps.filter(
      (timestamp) => now - timestamp < this.windowMs
    );

    const remaining = Math.max(
      0,
      this.maxRequests - activeRequests.length
    );

    return {
      allowed: remaining > 0,
      remaining,
      retryAfterMs:
        remaining > 0
          ? 0
          : Math.max(
              0,
              this.windowMs -
                (now - activeRequests[0])
            ),
      limit: this.maxRequests,
    };
  }

  /**
   * Reset one client's rate limit.
   */
  reset(clientId: string): void {
    this.clients.delete(clientId);
  }

  /**
   * Reset all clients.
   */
  resetAll(): void {
    this.clients.clear();
  }

  /**
   * Remove expired client records.
   */
  cleanup(): void {
    const now = Date.now();

    for (const [clientId, record] of this.clients) {
      record.timestamps = record.timestamps.filter(
        (timestamp) => now - timestamp < this.windowMs
      );

      const isBlocked = record.blockedUntil > now;
      const hasRequests = record.timestamps.length > 0;

      if (!isBlocked && !hasRequests) {
        this.clients.delete(clientId);
      }
    }
  }

  /**
   * Return the number of tracked clients.
   */
  getClientCount(): number {
    return this.clients.size;
  }
}
