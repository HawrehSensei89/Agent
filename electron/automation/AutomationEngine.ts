
import { randomUUID } from "node:crypto";

import { AutomationRegistry } from "./AutomationRegistry";

import type {
  AutomationEvent,
  AutomationExecution,
  AutomationStep,
  AutomationStepResult,
  AutomationTask
} from "./types";

export interface AutomationEngineOptions {
  defaultStepTimeoutMs?: number;

  authorizeStep?: (
    task: AutomationTask,
    step: AutomationStep
  ) => Promise<boolean>;

  approveStep?: (
    task: AutomationTask,
    step: AutomationStep
  ) => Promise<boolean>;

  onEvent?: (event: AutomationEvent) => void;

  isCancelled?: () => boolean;
}

export class AutomationEngine {
  constructor(
    private readonly registry: AutomationRegistry
  ) {}

  private emit(
    options: AutomationEngineOptions,
    event: AutomationEvent
  ): void {
    try {
      options.onEvent?.(event);
    } catch (error) {
      console.error("Automation event listener error:", error);
    }
  }

  private async executeWithTimeout(
    handler: (input: Record<string, unknown>) => Promise<unknown> | unknown,
    input: Record<string, unknown>,
    timeoutMs: number
  ): Promise<unknown> {
    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      return await Promise.race([
        Promise.resolve().then(() => handler(input)),

        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => {
            reject(new Error("Automation step timed out."));
          }, timeoutMs);
        })
      ]);
    } finally {
      if (timeout) {
        clearTimeout(timeout);
      }
    }
  }

  async execute(
    task: AutomationTask,
    options: AutomationEngineOptions = {}
  ): Promise<AutomationExecution> {
    const execution: AutomationExecution = {
      id: randomUUID(),
      taskId: task.id,
      status: "running",
      results: [],
      startedAt: Date.now()
    };

    const defaultTimeout = Math.max(
      1000,
      options.defaultStepTimeoutMs ?? 30000
    );

    try {
      for (const step of task.steps) {
        if (options.isCancelled?.()) {
          execution.status = "cancelled";
          break;
        }

        this.emit(options, {
          type: "step:started",
          taskId: task.id,
          executionId: execution.id,
          timestamp: Date.now(),
          data: { stepId: step.id }
        });

        const startedAt = Date.now();

        try {
          const handler = this.registry.get(step.action);

          if (!handler) {
            throw new Error(
              `Unregistered action: ${step.action}`
            );
          }

          if (options.authorizeStep) {
            const authorized = await options.authorizeStep(
              task,
              step
            );

            if (!authorized) {
              throw new Error("Permission denied for this action.");
            }
          } else {
            throw new Error(
              "No authorization provider configured."
            );
          }

          if (options.approveStep) {
            const approved = await options.approveStep(task, step);

            if (!approved) {
              throw new Error("Action was not approved.");
            }
          }

          if (options.isCancelled?.()) {
            execution.status = "cancelled";
            break;
          }

          const timeoutMs = Math.max(
            1000,
            step.timeoutMs ?? defaultTimeout
          );

          const output = await this.executeWithTimeout(
            handler,
            step.input ?? {},
            timeoutMs
          );

          const result: AutomationStepResult = {
            stepId: step.id,
            success: true,
            output,
            startedAt,
            completedAt: Date.now()
          };

          execution.results.push(result);

          this.emit(options, {
            type: "step:completed",
            taskId: task.id,
            executionId: execution.id,
            timestamp: Date.now(),
            data: { stepId: step.id }
          });
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "Unknown automation error.";

          execution.results.push({
            stepId: step.id,
            success: false,
            error: message,
            startedAt,
            completedAt: Date.now()
          });

          this.emit(options, {
            type: "step:failed",
            taskId: task.id,
            executionId: execution.id,
            timestamp: Date.now(),
            data: {
              stepId: step.id,
              error: message
            }
          });

          execution.status = "failed";
          execution.error = message;
          break;
        }
      }

      if (execution.status === "running") {
        execution.status = "completed";
      }
    } catch (error) {
      execution.status = "failed";
      execution.error =
        error instanceof Error
          ? error.message
          : "Unknown automation error.";
    }

    execution.completedAt = Date.now();

    return execution;
  }
}
