
import {
  AIProviderRegistry,
  type AIProviderMessage,
  type AIProviderResponse,
  type AIProviderType,
} from "./AIProvider";

import { ProviderFactory } from "./ProviderFactory";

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
  private registry: AIProviderRegistry;
  private history: AIProviderMessage[] = [];

  private mode: AIServiceMode;
  private cloudProvider: AIProviderType;
  private maxHistoryMessages: number;

  private initialized = false;

  constructor(options: AIServiceOptions = {}) {
    this.registry = new AIProviderRegistry();

    this.mode =
      options.mode ??
      (process.env.AKURA_AI_MODE as AIServiceMode) ??
      "both";

    this.cloudProvider =
      options.cloudProvider ??
      (process.env.AKURA_CLOUD_PROVIDER as AIProviderType) ??
      "gemini";

    this.maxHistoryMessages = options.maxHistoryMessages ?? 30;
  }

  /**
   * Initialize all enabled AI providers.
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    const configs = ProviderFactory.getDefaultConfigs();

    await ProviderFactory.initializeRegistry(
      configs,
      this.registry
    );

    this.initialized = true;

    console.log("[AKURA AI] Service initialized");
    console.log("[AKURA AI] Mode:", this.mode);
  }

  /**
   * Send a message to the selected AI provider.
   */
  async sendMessage(message: string): Promise<AIServiceResponse> {
    if (!this.initialized) {
      await this.initialize();
    }

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      return {
        success: false,
        content: "",
        error: "Message cannot be empty.",
      };
    }

    const userMessage: AIProviderMessage = {
      role: "user",
      content: trimmedMessage,
    };

    const messages = [...this.history, userMessage];

    const providers = this.getProviderOrder();

    let lastError = "No available AI provider.";

    for (const providerId of providers) {
      const provider = this.registry.get(providerId);

      if (!provider) continue;

      try {
        const response: AIProviderResponse =
          await provider.generate({
            messages,
          });

        if (!response.content?.trim()) {
          throw new Error("The AI provider returned an empty response.");
        }

        const assistantMessage: AIProviderMessage = {
          role: "assistant",
          content: response.content,
        };

        this.history.push(userMessage, assistantMessage);
        this.trimHistory();

        return {
          success: true,
          content: response.content,
          provider: response.provider,
          model: response.model,
        };
      } catch (error) {
        lastError =
          error instanceof Error
            ? error.message
            : "Unknown AI provider error.";

        console.error(
          `[AKURA AI] ${providerId} failed:`,
          lastError
        );

        if (this.mode !== "both") {
          break;
        }
      }
    }

    return {
      success: false,
      content: "",
      error: lastError,
    };
  }

  /**
   * Return all configured models and their availability.
   */
  async getModels(): Promise<AIModel[]> {
    if (!this.initialized) {
      await this.initialize();
    }

    const models: AIModel[] = [];

    for (const provider of this.registry.getAll()) {
      const info = provider.info;

      models.push({
        id: info.model,
        name: info.name,
        provider: info.id,
        type: info.id === "ollama" ? "local" : "cloud",
        available: await provider.isAvailable(),
      });
    }

    return models;
  }

  /**
   * Determine provider priority based on current mode.
   */
  private getProviderOrder(): AIProviderType[] {
    const cloudProviders: AIProviderType[] = [
      this.cloudProvider,
      "gemini",
      "groq",
      "openai",
    ];

    const localProviders: AIProviderType[] = [
      "ollama",
    ];

    if (this.mode === "local") {
      return localProviders;
    }

    if (this.mode === "cloud") {
      return [...new Set(cloudProviders)];
    }

    return [...new Set([
      ...cloudProviders,
      ...localProviders,
    ])];
  }

  /**
   * Keep conversation history within configured limits.
   */
  private trimHistory(): void {
    const maxMessages = this.maxHistoryMessages;

    if (this.history.length > maxMessages) {
      this.history = this.history.slice(-maxMessages);
    }
  }

  /**
   * Clear conversation history.
   */
  clearHistory(): void {
    this.history = [];
  }

  /**
   * Change AI operating mode.
   */
  setMode(mode: AIServiceMode): void {
    this.mode = mode;
  }

  getMode(): AIServiceMode {
    return this.mode;
  }

  /**
   * Dispose all registered providers.
   */
  async dispose(): Promise<void> {
    await this.registry.disposeAll();

    this.history = [];
    this.initialized = false;

    console.log("[AKURA AI] Service disposed");
  }
}
