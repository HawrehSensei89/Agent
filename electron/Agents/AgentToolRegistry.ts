
import type { AgentToolDefinition } from "./types";

export class AgentToolRegistry {
  private tools = new Map<string, AgentToolDefinition>();

  register(tool: AgentToolDefinition): void {
    const name = tool.name.trim();

    if (!name) {
      throw new Error("Tool name cannot be empty.");
    }

    if (typeof tool.execute !== "function") {
      throw new Error("Tool must provide an execute function.");
    }

    if (this.tools.has(name)) {
      throw new Error(`Tool "${name}" is already registered.`);
    }

    this.tools.set(name, {
      ...tool,
      name
    });
  }

  unregister(name: string): boolean {
    return this.tools.delete(name);
  }

  get(name: string): AgentToolDefinition | undefined {
    return this.tools.get(name);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  getAll(): AgentToolDefinition[] {
    return [...this.tools.values()];
  }

  getToolNames(): string[] {
    return [...this.tools.keys()];
  }

  clear(): void {
    this.tools.clear();
  }
}

export const agentToolRegistry = new AgentToolRegistry();
