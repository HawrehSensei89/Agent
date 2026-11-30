
export type AgentStatus =
  | "idle"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type AgentMessageRole =
  | "system"
  | "user"
  | "assistant"
  | "agent";

export interface AgentMessage {
  id: string;
  role: AgentMessageRole;
  content: string;
  agentId?: string;
  timestamp: number;
}

export interface AgentTask {
  id: string;
  title: string;
  description: string;
  input?: Record<string, unknown>;
  assignedAgentId: string;
  status: AgentStatus;
  createdAt: number;
  updatedAt: number;
}

export interface AgentResult {
  taskId: string;
  agentId: string;
  status: AgentStatus;
  output?: unknown;
  error?: string;
  startedAt: number;
  completedAt: number;
}

export interface AgentToolRequest {
  toolName: string;
  input: Record<string, unknown>;
}

export interface AgentToolDefinition {
  name: string;
  description: string;
  requiresApproval: boolean;

  execute: (
    input: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<unknown>;
}

export interface AgentContext {
  task: AgentTask;
  history: AgentMessage[];
  signal: AbortSignal;

  invokeTool: (
    request: AgentToolRequest
  ) => Promise<unknown>;

  sendMessage: (
    content: string
  ) => void;
}

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  capabilities: string[];

  execute: (
    context: AgentContext
  ) => Promise<unknown>;
}

export interface AgentEvent {
  type:
    | "agent:started"
    | "agent:completed"
    | "agent:failed"
    | "agent:cancelled"
    | "agent:message"
    | "tool:started"
    | "tool:completed"
    | "tool:failed";

  agentId: string;
  taskId: string;
  timestamp: number;
  data?: Record<string, unknown>;
}

export interface AgentExecutorOptions {
  authorizeTool?: (
    agent: AgentDefinition,
    tool: AgentToolDefinition
  ) => Promise<boolean>;

  approveTool?: (
    agent: AgentDefinition,
    tool: AgentToolDefinition,
    input: Record<string, unknown>
  ) => Promise<boolean>;

  onEvent?: (event: AgentEvent) => void;
}

export interface AgentCoordinatorOptions {
  maxConcurrentAgents?: number;
  executor?: AgentExecutorOptions;
}

export interface AgentWorkflowStep {
  agentId: string;
  title: string;
  description: string;
  input?: Record<string, unknown>;
}

export interface AgentWorkflowResult {
  id: string;
  status: AgentStatus;
  results: AgentResult[];
  startedAt: number;
  completedAt: number;
  error?: string;
}
