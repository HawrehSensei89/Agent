import {
  AIProviderRegistry,
  type AIProviderConfig,
  type AIProviderType,
  type IAIProvider,
} from "./AIProvider";
import { GeminiProvider } from "./providers/GeminiProvider";
import { OpenAICompatibleProvider } from "./providers/OpenAICompatibleProvider";
import { ENV } from "../config/env";

export class ProviderFactory {
  static create(providerId: AIProviderType): IAIProvider {
    switch (providerId) {
      case "gemini":
        return new GeminiProvider();
      case "openai":
      case "groq":
      case "ollama":
        return new OpenAICompatibleProvider(providerId);
      default:
        throw new Error(`Unsupported provider: ${providerId}`);
    }
  }

  static async createAndInitialize(config: AIProviderConfig): Promise<IAIProvider> {
    const provider = this.create(config.id);
    try {
      await provider.initialize(config);
      return provider;
    } catch (error) {
      await provider.dispose?.();
      throw error;
    }
  }

  static async initializeRegistry(configs: AIProviderConfig[]): Promise<AIProviderRegistry> {
    const registry = new AIProviderRegistry();

    for (const config of configs) {
      if (!config.enabled) continue;
      try {
        registry.register(await this.createAndInitialize(config));
        console.info(`[AKURA] Provider initialized: ${config.id}`);
      } catch (error) {
        console.warn(`[AKURA] Provider unavailable: ${config.id}`, error);
      }
    }

    return registry;
  }

  static getDefaultConfigs(): AIProviderConfig[] {
    return [
      {
        id: "gemini",
        name: "Google Gemini",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        apiKey: ENV.ai.gemini.apiKey,
        model: ENV.ai.gemini.model,
        enabled: ENV.ai.mode !== "local" && Boolean(ENV.ai.gemini.apiKey),
        timeout: ENV.ai.timeout,
      },
      {
        id: "groq",
        name: "Groq",
        baseUrl: "https://api.groq.com/openai/v1",
        apiKey: ENV.ai.groq.apiKey,
        model: ENV.ai.groq.model,
        enabled: ENV.ai.mode !== "local" && Boolean(ENV.ai.groq.apiKey),
        timeout: ENV.ai.timeout,
      },
      {
        id: "openai",
        name: "OpenAI",
        baseUrl: ENV.ai.openai.baseURL,
        apiKey: ENV.ai.openai.apiKey,
        model: ENV.ai.openai.model,
        enabled: ENV.ai.mode !== "local" && Boolean(ENV.ai.openai.apiKey),
        timeout: ENV.ai.timeout,
      },
      {
        id: "ollama",
        name: "Ollama",
        baseUrl: ENV.ai.local.baseURL,
        model: ENV.ai.local.model,
        enabled: ENV.ai.mode !== "cloud",
        timeout: ENV.ai.timeout,
      },
    ];
  }
}
