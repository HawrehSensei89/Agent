
import { randomUUID } from "node:crypto";

import { AgentRegistry } from "./AgentRegistry";
import { AgentToolRegistry } from "./AgentToolRegistry";
import { AgentExecutor } from "./AgentExecutor";

import type {
  AgentCoordinatorOptions,
  AgentResult,
  AgentTask,
  AgentWorkflowResult,
  AgentWorkflowStep
} from "./types";

export class AgentCoordinator {
  private readonly executor: AgentExecutor;

  private readonly activeRuns = new Map<
    string,
    AbortController
  >();

  private readonly maxConcurrentAgents: number;

  constructor(
    private readonly agents: AgentRegistry,
    tools: AgentToolRegistry,
    options: AgentCoordinatorOptions = {}
  ) {
    this.maxConcurrentAgents = Math.max(
      1,
      options.maxConcurrentAgents ?? 3
    );

    this.executor = new AgentExecutor(
      agents,
      tools,
      options.executor
    );
  }

  async run(
    agentId: string,
    title: string,
    description: string,
    input: Record<string, unknown> = {}
  ): Promise<AgentResult> {
    if (!this.agents.has(agentId)) {
      throw new Error(`Agent "${agentId}" does not exist.`);
    }

    if (this.activeRuns.size >= this.maxConcurrentAgents) {
      throw new Error("Maximum concurrent agent limit reached.");
    }

    const taskId = randomUUID();

    const task: AgentTask = {
      id: taskId,
      title,
      description,
      input,
      assignedAgentId: agentId,
      status: "running",
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const controller = new AbortController();

    this.activeRuns.set(taskId, controller);

    try {
      return await this.executor.execute(
        task,
        controller.signal
      );
    } finally {
      this.activeRuns.delete(taskId);
    }
  }

  async runWorkflow(
    steps: AgentWorkflowStep[]
  ): Promise<AgentWorkflowResult> {
    const workflowId = randomUUID();
    const startedAt = Date.now();

    const workflow: AgentWorkflowResult = {
      id: workflowId,
      status: "running",
      results: [],
      startedAt,
      completedAt: startedAt
    };

    if (!steps.length) {
      workflow.status = "failed";
      workflow.error = "Workflow cannot be empty.";
      workflow.completedAt = Date.now();

      return workflow;
    }

    const controller = new AbortController();

    this.activeRuns.set(workflowId, controller);

    try {
      for (const step of steps) {
        if (controller.signal.aborted) {
          workflow.status = "cancelled";
          break;
        }

        if (!this.agents.has(step.agentId)) {
          workflow.status = "failed";
          workflow.error = `Agent "${step.agentId}" not found.`;
          break;
        }

        const task: AgentTask = {
          id: randomUUID(),
          title: step.title,
          description: step.description,
          input: step.input,
          assignedAgentId: step.agentId,
          status: "running",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };

        const result = await this.executor.execute(
          task,
          controller.signal
        );

        workflow.results.push(result);

        if (result.status !== "completed") {
          workflow.status = result.status;
          workflow.error = result.error;
          break;
        }
      }

      if (workflow.status === "running") {
        workflow.status = "completed";
      }
    } catch (error) {
      workflow.status = "failed";

      workflow.error =
        error instanceof Error
          ? error.message
          : "Unknown workflow error.";
    } finally {
      this.activeRuns.delete(workflowId);
      workflow.completedAt = Date.now();
    }

    return workflow;
  }

  cancel(runId: string): boolean {
    const controller = this.activeRuns.get(runId);

    if (!controller) {
      return false;
    }

    controller.abort();

    return true;
  }

  getActiveRunCount(): number {
    return this.activeRuns.size;
  }

  getRegisteredAgents() {
    return this.agents.getAll();
  }

  shutdown(): void {
    for (const controller of this.activeRuns.values()) {
      controller.abort();
    }

    this.activeRuns.clear();
  }
}
