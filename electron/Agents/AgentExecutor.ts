
import { randomUUID } from "node:crypto";

import { AgentRegistry } from "./AgentRegistry";
import { AgentToolRegistry } from "./AgentToolRegistry";

import type {
  AgentDefinition,
  AgentEvent,
  AgentExecutorOptions,
  AgentMessage,
  AgentResult,
  AgentTask,
  AgentToolDefinition
} from "./types";

export class AgentExecutor {
  constructor(
    private readonly agents: AgentRegistry,
    private readonly tools: AgentToolRegistry,
    private readonly options: AgentExecutorOptions = {}
  ) {}

  private emit(event: AgentEvent): void {
    try {
      this.options.onEvent?.(event);
    } catch (error) {
      console.error("Agent event error:", error);
    }
  }

  private async invokeTool(
    agent: AgentDefinition,
    toolName: string,
    input: Record<string, unknown>,
    signal: AbortSignal
  ): Promise<unknown> {
    if (signal.aborted) {
      throw new Error("Agent execution was cancelled.");
    }

    const tool = this.tools.get(toolName);

    if (!tool) {
      throw new Error(`Unknown tool: ${toolName}`);
    }

    if (!agent.capabilities.includes(toolName)) {
      throw new Error(
        `Agent "${agent.id}" cannot use "${toolName}".`
      );
    }

    if (!this.options.authorizeTool) {
      throw new Error("Tool authorization is not configured.");
    }

    const authorized = await this.options.authorizeTool(
      agent,
      tool
    );

    if (!authorized) {
      throw new Error("Tool permission denied.");
    }

    if (tool.requiresApproval) {
      if (!this.options.approveTool) {
        throw new Error("Tool approval is not configured.");
      }

      const approved = await this.options.approveTool(
        agent,
        tool,
        input
      );

      if (!approved) {
        throw new Error("Tool execution was not approved.");
      }
    }

    if (signal.aborted) {
      throw new Error("Agent execution was cancelled.");
    }

    this.emit({
      type: "tool:started",
      agentId: agent.id,
      taskId: "active",
      timestamp: Date.now(),
      data: { toolName }
    });

    try {
      const result = await tool.execute(input, signal);

      if (signal.aborted) {
        throw new Error("Agent execution was cancelled.");
      }

      this.emit({
        type: "tool:completed",
        agentId: agent.id,
        taskId: "active",
        timestamp: Date.now(),
        data: { toolName }
      });

      return result;
    } catch (error) {
      this.emit({
        type: "tool:failed",
        agentId: agent.id,
        taskId: "active",
        timestamp: Date.now(),
        data: {
          toolName,
          error:
            error instanceof Error
              ? error.message
              : "Unknown tool error."
        }
      });

      throw error;
    }
  }

  async execute(
    task: AgentTask,
    signal: AbortSignal
  ): Promise<AgentResult> {
    const startedAt = Date.now();

    const result: AgentResult = {
      taskId: task.id,
      agentId: task.assignedAgentId,
      status: "running",
      startedAt,
      completedAt: startedAt
    };

    const agent = this.agents.get(task.assignedAgentId);

    if (!agent) {
      return {
        ...result,
        status: "failed",
        error: "Agent not found.",
        completedAt: Date.now()
      };
    }

    const history: AgentMessage[] = [];

    this.emit({
      type: "agent:started",
      agentId: agent.id,
      taskId: task.id,
      timestamp: Date.now()
    });

    const context = {
      task,
      history,
      signal,

      invokeTool: async ({
        toolName,
        input
      }: {
        toolName: string;
        input: Record<string, unknown>;
      }) => {
        return this.invokeTool(
          agent,
          toolName,
          input,
          signal
        );
      },

      sendMessage: (content: string) => {
        if (typeof content !== "string" || !content.trim()) {
          return;
        }

        const message: AgentMessage = {
          id: randomUUID(),
          role: "agent",
          content: content.slice(0, 10000),
          agentId: agent.id,
          timestamp: Date.now()
        };

        history.push(message);

        this.emit({
          type: "agent:message",
          agentId: agent.id,
          taskId: task.id,
          timestamp: message.timestamp,
          data: {
            messageId: message.id,
            content: message.content
          }
        });
      }
    };

    try {
      if (signal.aborted) {
        throw new Error("Agent execution was cancelled.");
      }

      const output = await agent.execute(context);

      if (signal.aborted) {
        throw new Error("Agent execution was cancelled.");
      }

      result.status = "completed";
      result.output = output;

      this.emit({
        type: "agent:completed",
        agentId: agent.id,
        taskId: task.id,
        timestamp: Date.now()
      });
    } catch (error) {
      const cancelled = signal.aborted;

      result.status = cancelled ? "cancelled" : "failed";

      result.error =
        error instanceof Error
          ? error.message
          : "Unknown agent error.";

      this.emit({
        type: cancelled ? "agent:cancelled" : "agent:failed",
        agentId: agent.id,
        taskId: task.id,
        timestamp: Date.now(),
        data: { error: result.error }
      });
    }

    result.completedAt = Date.now();

    return result;
  }
}
