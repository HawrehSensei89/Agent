
export type AutomationStatus =
  | "idle"
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type AutomationTrigger =
  | "manual"
  | "scheduled"
  | "event";

export interface AutomationStep {
  id: string;
  name: string;
  description?: string;
  action: string;
  input?: Record<string, unknown>;
  timeoutMs?: number;
}

export interface AutomationTask {
  id: string;
  name: string;
  description?: string;
  trigger: AutomationTrigger;
  status: AutomationStatus;
  steps: AutomationStep[];
  createdAt: number;
  updatedAt: number;
  scheduledAt?: number;
}

export interface AutomationStepResult {
  stepId: string;
  success: boolean;
  output?: unknown;
  error?: string;
  startedAt: number;
  completedAt: number;
}

export interface AutomationExecution {
  id: string;
  taskId: string;
  status: AutomationStatus;
  results: AutomationStepResult[];
  startedAt: number;
  completedAt?: number;
  error?: string;
}

export interface AutomationOptions {
  maxConcurrentTasks?: number;
  defaultStepTimeoutMs?: number;
  requireApproval?: boolean;
}

export interface AutomationEvent {
  type:
    | "task:created"
    | "task:started"
    | "task:completed"
    | "task:failed"
    | "task:cancelled"
    | "step:started"
    | "step:completed"
    | "step:failed";

  taskId: string;
  executionId?: string;
  timestamp: number;
  data?: Record<string, unknown>;
}
