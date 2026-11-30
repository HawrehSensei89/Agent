import {
  AIProviderRegistry,
  type AIProviderMessage,
  type AIProviderType,
} from "./AIProvider";
import { ProviderFactory } from "./ProviderFactory";
import { ENV } from "../config/env";

export type AIServiceMode = "cloud" | "local" | "both";

export interface AIModel {
  id: string;
  name: string;
  provider: AIProviderType;
  type: "cloud" | "local";
  available: boolean;
}

export interface AIServiceResponse {
  success: boolean;
  content: string;
  provider?: AIProviderType;
  model?: string;
  error?: string;
}

export interface AIServiceOptions {
  mode?: AIServiceMode;
  cloudProvider?: AIProviderType;
  maxHistoryMessages?: number;
}

export class AIService {
  private registry = new AIProviderRegistry();
  private history: AIProviderMessage[] = [];
  private mode: AIServiceMode;
  private cloudProvider: AIProviderType;
  private maxHistoryMessages: number;
  private initialization: Promise<void> | null = null;
  private initialized = false;

  constructor(options: AIServiceOptions = {}) {
    this.mode = options.mode ?? ENV.ai.mode;
    this.cloudProvider = options.cloudProvider ?? ENV.ai.cloudProvider;
    this.maxHistoryMessages = Math.max(2, options.maxHistoryMessages ?? ENV.ai.maxHistoryMessages);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initialization) return this.initialization;

    this.initialization = (async () => {
      const configured = await ProviderFactory.initializeRegistry(
        ProviderFactory.getDefaultConfigs()
      );

      for (const provider of configured.getAll()) {
        this.registry.register(provider);
      }

      this.initialized = true;
      console.info("[AKURA AI] Initialized", {
        mode: this.mode,
        providers: this.registry.getAll().map((provider) => provider.id),
      });
    })();

    try {
      await this.initialization;
    } catch (error) {
      this.initialization = null;
      throw error;
    }
  }

  async sendMessage(message: string, modelId?: string): Promise<AIServiceResponse> {
    await this.initialize();

    const content = message.trim();
    if (!content || content.length > 20000) {
      return { success: false, content: "", error: "Message must contain 1–20000 characters." };
    }

    const userMessage: AIProviderMessage = { role: "user", content };
    const messages = [...this.history, userMessage];
    const providerIds = this.getProviderOrder();
    if (modelId) {
      const allowedProviders = new Set(this.getProviderOrder());
      const selectedProvider = this.registry.getAll().find((provider) =>
        allowedProviders.has(provider.id) &&
        (provider.id === modelId || provider.info.models.includes(modelId))
      );
      if (!selectedProvider) {
        return { success: false, content: "", error: "The selected model is not configured." };
      }
      const remaining = providerIds.filter((id) => id !== selectedProvider.id);
      providerIds.splice(0, providerIds.length, selectedProvider.id, ...remaining);
    }
    let lastError = "No configured AI provider is available.";

    for (const providerId of providerIds) {
      if (!this.registry.has(providerId)) continue;

      const provider = this.registry.get(providerId);
      try {
        const response = await provider.generate({ messages, ...(modelId ? { model: modelId } : {}) });
        if (!response.content?.trim()) throw new Error("The provider returned an empty response.");

        this.history.push(userMessage, { role: "assistant", content: response.content });
        this.trimHistory();

        return {
          success: true,
          content: response.content,
          provider: response.provider,
          model: response.model,
        };
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Unknown provider error.";
        console.warn(`[AKURA AI] ${providerId} failed:`, lastError);
        if (this.mode !== "both") break;
      }
    }

    return { success: false, content: "", error: lastError };
  }

  async getModels(): Promise<AIModel[]> {
    await this.initialize();

    return Promise.all(this.registry.getAll().map(async (provider) => ({
      id: provider.info.models[0] ?? provider.id,
      name: provider.info.name,
      provider: provider.id,
      type: provider.id === "ollama" ? "local" as const : "cloud" as const,
      available: await provider.isAvailable().catch(() => false),
    })));
  }

  private getProviderOrder(): AIProviderType[] {
    const cloud: AIProviderType[] = [this.cloudProvider, "gemini", "groq", "openai"];
    const local: AIProviderType[] = ["ollama"];

    if (this.mode === "local") return local;
    if (this.mode === "cloud") return [...new Set(cloud)];
    return [...new Set([...cloud, ...local])];
  }

  private trimHistory(): void {
    if (this.history.length > this.maxHistoryMessages) {
      this.history = this.history.slice(-this.maxHistoryMessages);
    }
  }

  clearHistory(): void {
    this.history = [];
  }

  setMode(mode: AIServiceMode): void {
    this.mode = mode;
  }

  getMode(): AIServiceMode {
    return this.mode;
  }

  async dispose(): Promise<void> {
    await this.registry.disposeAll();
    this.history = [];
    this.initialized = false;
    this.initialization = null;
  }
}
