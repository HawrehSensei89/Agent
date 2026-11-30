
import { randomUUID } from "node:crypto";

// ==========================================
// AKURA - AI Provider Architecture
// ==========================================

export type AIProviderType =
  | "gemini"
  | "groq"
  | "openai"
  | "anthropic"
  | "ollama"
  | "custom";

export type AIMessageRole =
  | "system"
  | "user"
  | "assistant";

export interface AIProviderMessage {
  role: AIMessageRole;
  content: string;
}

export interface AIProviderRequest {
  messages: AIProviderMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AIProviderResponse {
  id: string;
  content: string;
  model: string;
  provider: AIProviderType;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  timestamp: number;
}

export interface AIProviderInfo {
  id: AIProviderType;
  name: string;
  models: string[];
  requiresApiKey: boolean;
  supportsStreaming: boolean;
  supportsTools: boolean;
}

export interface AIProviderConfig {
  id: AIProviderType;
  name: string;
  baseUrl: string;
  apiKey?: string;
  model: string;
  enabled: boolean;
  timeout?: number;
}

// ==========================================
// Provider Interface
// ==========================================

export interface IAIProvider {
  readonly id: AIProviderType;

  readonly info: AIProviderInfo;

  initialize(config: AIProviderConfig): Promise<void>;

  generate(
    request: AIProviderRequest
  ): Promise<AIProviderResponse>;

  isAvailable(): Promise<boolean>;

  dispose?(): Promise<void>;
}

// ==========================================
// Abstract Provider
// ==========================================

export abstract class BaseAIProvider
  implements IAIProvider
{
  abstract readonly id: AIProviderType;

  abstract readonly info: AIProviderInfo;

  protected config!: AIProviderConfig;

  protected initialized = false;

  async initialize(
    config: AIProviderConfig
  ): Promise<void> {
    if (!config.enabled) {
      throw new Error(
        `${config.name} provider is disabled.`
      );
    }

    if (!config.model) {
      throw new Error("AI model is required.");
    }

    if (
      config.apiKey === "" &&
      this.info.requiresApiKey
    ) {
      throw new Error(
        `${config.name} API key is missing.`
      );
    }

    this.config = config;
    this.initialized = true;
  }

  abstract generate(
    request: AIProviderRequest
  ): Promise<AIProviderResponse>;

  abstract isAvailable(): Promise<boolean>;

  protected createResponse(
    content: string,
    model: string,
    usage?: AIProviderResponse["usage"]
  ): AIProviderResponse {
    return {
      id: randomUUID(),
      content,
      model,
      provider: this.id,
      usage,
      timestamp: Date.now(),
    };
  }

  protected ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error(
        `${this.info.name} is not initialized.`
      );
    }
  }

  async dispose(): Promise<void> {
    this.initialized = false;
  }
}

// ==========================================
// Provider Registry
// ==========================================

export class AIProviderRegistry {
  private providers = new Map<
    AIProviderType,
    IAIProvider
  >();

  register(provider: IAIProvider): void {
    if (this.providers.has(provider.id)) {
      throw new Error(
        `Provider ${provider.id} already registered.`
      );
    }

    this.providers.set(provider.id, provider);
  }

  get(id: AIProviderType): IAIProvider {
    const provider = this.providers.get(id);

    if (!provider) {
      throw new Error(
        `Provider ${id} is not registered.`
      );
    }

    return provider;
  }

  has(id: AIProviderType): boolean {
    return this.providers.has(id);
  }

  getAll(): IAIProvider[] {
    return Array.from(this.providers.values());
  }

  async getAvailable(): Promise<IAIProvider[]> {
    const results = await Promise.all(
      this.getAll().map(async (provider) => ({
        provider,
        available: await provider.isAvailable().catch(
          () => false
        ),
      }))
    );

    return results
      .filter((result) => result.available)
      .map((result) => result.provider);
  }

  async disposeAll(): Promise<void> {
    await Promise.all(
      this.getAll().map(async (provider) => {
        await provider.dispose?.();
      })
    );

    this.providers.clear();
  }
}

// ==========================================
// Default Provider Information
// ==========================================

export const AI_PROVIDER_CATALOG: AIProviderInfo[] = [
  {
    id: "gemini",
    name: "Google Gemini",
    models: ["gemini-2.5-flash"],
    requiresApiKey: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: "groq",
    name: "Groq",
    models: ["llama-3.3-70b-versatile"],
    requiresApiKey: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: "openai",
    name: "OpenAI",
    models: ["gpt-4.1-mini"],
    requiresApiKey: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    models: ["claude-sonnet-4-20250514"],
    requiresApiKey: true,
    supportsStreaming: true,
    supportsTools: true,
  },
  {
    id: "ollama",
    name: "Ollama Local",
    models: ["llama3.2"],
    requiresApiKey: false,
    supportsStreaming: true,
    supportsTools: false,
  },
];

// ==========================================
// Provider Factory
// ==========================================

export function createProviderConfig(
  id: AIProviderType,
  overrides: Partial<AIProviderConfig> = {}
): AIProviderConfig {
  const info = AI_PROVIDER_CATALOG.find(
    (provider) => provider.id === id
  );

  if (!info) {
    throw new Error(
      `Unknown AI provider: ${id}`
    );
  }

  return {
    id,
    name: info.name,
    baseUrl: "",
    model: info.models[0],
    enabled: true,
    ...overrides,
  };
}
