
export type AutomationActionHandler = (
  input: Record<string, unknown>
) => Promise<unknown> | unknown;

export class AutomationRegistry {
  private handlers = new Map<string, AutomationActionHandler>();

  register(
    action: string,
    handler: AutomationActionHandler
  ): void {
    const normalized = action.trim();

    if (!normalized) {
      throw new Error("Action name cannot be empty.");
    }

    if (this.handlers.has(normalized)) {
      throw new Error(`Action "${normalized}" is already registered.`);
    }

    this.handlers.set(normalized, handler);
  }

  unregister(action: string): boolean {
    return this.handlers.delete(action);
  }

  has(action: string): boolean {
    return this.handlers.has(action);
  }

  get(action: string): AutomationActionHandler | undefined {
    return this.handlers.get(action);
  }

  getRegisteredActions(): string[] {
    return [...this.handlers.keys()];
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const automationRegistry = new AutomationRegistry();
