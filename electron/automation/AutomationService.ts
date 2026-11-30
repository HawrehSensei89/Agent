
import { randomUUID } from "node:crypto";

import {
  AutomationRegistry,
  type AutomationActionHandler
} from "./AutomationRegistry";

import {
  AutomationEngine,
  type AutomationEngineOptions
} from "./AutomationEngine";

import { AutomationScheduler } from "./AutomationScheduler";

import type {
  AutomationEvent,
  AutomationExecution,
  AutomationOptions,
  AutomationStep,
  AutomationTask
} from "./types";

export interface AutomationServiceOptions extends AutomationOptions {
  authorizeStep?: AutomationEngineOptions["authorizeStep"];
  approveStep?: AutomationEngineOptions["approveStep"];
  onEvent?: (event: AutomationEvent) => void;
}

export interface CreateAutomationInput {
  name: string;
  description?: string;
  steps: AutomationStep[];
  trigger?: "manual" | "scheduled" | "event";
  scheduledAt?: number;
}

export class AutomationService {
  private readonly tasks = new Map<string, AutomationTask>();
  private readonly executions = new Map<string, AutomationExecution>();
  private readonly cancelledTasks = new Set<string>();
  private readonly activeTasks = new Set<string>();

  private readonly registry: AutomationRegistry;
  private readonly engine: AutomationEngine;
  private readonly scheduler: AutomationScheduler;

  private readonly maxConcurrentTasks: number;
  private readonly defaultStepTimeoutMs: number;
  private readonly requireApproval: boolean;

  constructor(
    private readonly options: AutomationServiceOptions = {}
  ) {
    this.registry = new AutomationRegistry();
    this.engine = new AutomationEngine(this.registry);

    this.maxConcurrentTasks = Math.max(
      1,
      options.maxConcurrentTasks ?? 2
    );

    this.defaultStepTimeoutMs = Math.max(
      1000,
      options.defaultStepTimeoutMs ?? 30000
    );

    this.requireApproval = options.requireApproval ?? true;

    this.scheduler = new AutomationScheduler(
      async (taskId) => {
        await this.runTask(taskId);
      }
    );
  }

  private emit(event: AutomationEvent): void {
    try {
      this.options.onEvent?.(event);
    } catch (error) {
      console.error("Automation event error:", error);
    }
  }

  registerAction(
    action: string,
    handler: AutomationActionHandler
  ): void {
    this.registry.register(action, handler);
  }

  unregisterAction(action: string): boolean {
    return this.registry.unregister(action);
  }

  getRegisteredActions(): string[] {
    return this.registry.getRegisteredActions();
  }

  createTask(input: CreateAutomationInput): AutomationTask {
    const name = input.name.trim();

    if (!name) {
      throw new Error("Task name cannot be empty.");
    }

    if (!Array.isArray(input.steps) || input.steps.length === 0) {
      throw new Error("Task must contain at least one step.");
    }

    const steps = input.steps.map((step) => {
      if (!step.id?.trim() || !step.action?.trim()) {
        throw new Error("Every step needs an ID and action.");
      }

      if (!this.registry.has(step.action)) {
        throw new Error(
          `Action "${step.action}" is not registered.`
        );
      }

      return {
        ...step,
        input: step.input ? { ...step.input } : {}
      };
    });

    const now = Date.now();

    const task: AutomationTask = {
      id: randomUUID(),
      name,
      description: input.description,
      trigger: input.trigger ?? "manual",
      status: "idle",
      steps,
      createdAt: now,
      updatedAt: now,
      scheduledAt: input.scheduledAt
    };

    this.tasks.set(task.id, task);

    this.emit({
      type: "task:created",
      taskId: task.id,
      timestamp: now
    });

    return task;
  }

  getTask(taskId: string): AutomationTask | undefined {
    return this.tasks.get(taskId);
  }

  getAllTasks(): AutomationTask[] {
    return [...this.tasks.values()];
  }

  getExecutions(taskId?: string): AutomationExecution[] {
    const all = [...this.executions.values()];

    return taskId
      ? all.filter((execution) => execution.taskId === taskId)
      : all;
  }

  async runTask(taskId: string): Promise<AutomationExecution> {
    const task = this.tasks.get(taskId);

    if (!task) {
      throw new Error("Automation task not found.");
    }

    if (this.activeTasks.has(taskId)) {
      throw new Error("This task is already running.");
    }

    if (this.activeTasks.size >= this.maxConcurrentTasks) {
      throw new Error("Automation concurrency limit reached.");
    }

    this.scheduler.cancel(taskId);
    this.cancelledTasks.delete(taskId);
    this.activeTasks.add(taskId);

    task.status = "running";
    task.updatedAt = Date.now();

    this.emit({
      type: "task:started",
      taskId,
      timestamp: Date.now()
    });

    try {
      const engineOptions: AutomationEngineOptions = {
        defaultStepTimeoutMs: this.defaultStepTimeoutMs,

        authorizeStep: this.options.authorizeStep,

        approveStep: this.requireApproval
          ? this.options.approveStep ??
            (async () => false)
          : this.options.approveStep,

        isCancelled: () => this.cancelledTasks.has(taskId),

        onEvent: (event) => this.emit(event)
      };

      const execution = await this.engine.execute(
        task,
        engineOptions
      );

      this.executions.set(execution.id, execution);

      task.status = execution.status;
      task.updatedAt = Date.now();

      if (execution.status === "completed") {
        this.emit({
          type: "task:completed",
          taskId,
          executionId: execution.id,
          timestamp: Date.now()
        });
      } else if (execution.status === "cancelled") {
        this.emit({
          type: "task:cancelled",
          taskId,
          executionId: execution.id,
          timestamp: Date.now()
        });
      } else {
        this.emit({
          type: "task:failed",
          taskId,
          executionId: execution.id,
          timestamp: Date.now(),
          data: { error: execution.error }
        });
      }

      return execution;
    } finally {
      this.activeTasks.delete(taskId);
      this.cancelledTasks.delete(taskId);
    }
  }

  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);

    if (!task) {
      return false;
    }

    if (this.scheduler.cancel(taskId)) {
      task.status = "cancelled";
      task.updatedAt = Date.now();

      this.emit({
        type: "task:cancelled",
        taskId,
        timestamp: Date.now()
      });

      return true;
    }

    if (this.activeTasks.has(taskId)) {
      this.cancelledTasks.add(taskId);
      return true;
    }

    return false;
  }

  scheduleTask(
    taskId: string,
    scheduledAt: number
  ): void {
    const task = this.tasks.get(taskId);

    if (!task) {
      throw new Error("Automation task not found.");
    }

    if (this.activeTasks.has(taskId)) {
      throw new Error("Cannot schedule a running task.");
    }

    this.scheduler.schedule(taskId, scheduledAt);

    task.trigger = "scheduled";
    task.status = "pending";
    task.scheduledAt = scheduledAt;
    task.updatedAt = Date.now();
  }

  deleteTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);

    if (!task || this.activeTasks.has(taskId)) {
      return false;
    }

    this.scheduler.cancel(taskId);
    this.tasks.delete(taskId);

    return true;
  }

  shutdown(): void {
    this.scheduler.cancelAll();

    for (const taskId of this.activeTasks) {
      this.cancelledTasks.add(taskId);
    }
  }
}

export const automationService = new AutomationService();
