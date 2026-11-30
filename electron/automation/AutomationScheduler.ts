
export type ScheduledCallback = (
  taskId: string
) => Promise<void> | void;

export class AutomationScheduler {
  private timers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  constructor(
    private readonly onSchedule: ScheduledCallback
  ) {}

  schedule(
    taskId: string,
    scheduledAt: number
  ): void {
    if (!taskId.trim()) {
      throw new Error("Task ID cannot be empty.");
    }

    this.cancel(taskId);

    const delay = scheduledAt - Date.now();

    if (!Number.isFinite(delay) || delay <= 0) {
      throw new Error("Scheduled time must be in the future.");
    }

    const timer = setTimeout(() => {
      this.timers.delete(taskId);

      Promise.resolve(this.onSchedule(taskId)).catch(
        (error) => {
          console.error("Scheduled automation failed:", error);
        }
      );
    }, delay);

    this.timers.set(taskId, timer);
  }

  cancel(taskId: string): boolean {
    const timer = this.timers.get(taskId);

    if (!timer) {
      return false;
    }

    clearTimeout(timer);
    this.timers.delete(taskId);

    return true;
  }

  cancelAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }

    this.timers.clear();
  }

  hasSchedule(taskId: string): boolean {
    return this.timers.has(taskId);
  }

  getScheduledCount(): number {
    return this.timers.size;
  }
}
