
import type { AgentDefinition } from "./types";

export class AgentRegistry {
  private agents = new Map<string, AgentDefinition>();

  register(agent: AgentDefinition): void {
    const id = agent.id.trim();

    if (!id) {
      throw new Error("Agent ID cannot be empty.");
    }

    if (!agent.name.trim()) {
      throw new Error("Agent name cannot be empty.");
    }

    if (typeof agent.execute !== "function") {
      throw new Error("Agent must provide an execute function.");
    }

    if (this.agents.has(id)) {
      throw new Error(`Agent "${id}" is already registered.`);
    }

    this.agents.set(id, {
      ...agent,
      id,
      capabilities: [...new Set(agent.capabilities)]
    });
  }

  unregister(agentId: string): boolean {
    return this.agents.delete(agentId);
  }

  get(agentId: string): AgentDefinition | undefined {
    return this.agents.get(agentId);
  }

  has(agentId: string): boolean {
    return this.agents.has(agentId);
  }

  getAll(): AgentDefinition[] {
    return [...this.agents.values()];
  }

  getByCapability(capability: string): AgentDefinition[] {
    return this.getAll().filter((agent) =>
      agent.capabilities.includes(capability)
    );
  }

  getAgentCount(): number {
    return this.agents.size;
  }

  clear(): void {
    this.agents.clear();
  }
}

export const agentRegistry = new AgentRegistry();
