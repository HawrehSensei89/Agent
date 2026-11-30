
import {
  AIProviderConfig,
  AIProviderRegistry,
  AIProviderType,
  IAIProvider,
} from "./AIProvider";

import { GeminiProvider } from "./providers/GeminiProvider";

import { OpenAICompatibleProvider } from "./providers/OpenAICompatibleProvider";

// ==========================================
// AKURA - AI Provider Factory
// ==========================================

export class ProviderFactory {
  // ========================================
  // Create Provider
  // ========================================

  static create(
    providerId: AIProviderType
  ): IAIProvider {
    switch (providerId) {
      case "gemini":
        return new GeminiProvider();

      case "openai":
      case "groq":
      case "ollama":
        return new OpenAICompatibleProvider(
          providerId
        );

      default:
        throw new Error(
          `Unsupported provider: ${providerId}`
        );
    }
  }

  // ========================================
  // Initialize Provider
  // ========================================

  static async createAndInitialize(
    config: AIProviderConfig
  ): Promise<IAIProvider> {
    const provider = this.create(config.id);

    try {
      await provider.initialize(config);
      return provider;
    } catch (error) {
      await provider.dispose?.();
      throw error;
    }
  }

  // ========================================
  // Register Multiple Providers
  // ========================================

  static async initializeRegistry(
    configs: AIProviderConfig[]
  ): Promise<AIProviderRegistry> {
    const registry = new AIProviderRegistry();

    for (const config of configs) {
      if (!config.enabled) {
        continue;
      }

      try {
        const provider =
          await this.createAndInitialize(config);

        registry.register(provider);

        console.log(
          `[AKURA] Provider initialized: ${config.id}`
        );
      } catch (error) {
        console.error(
          `[AKURA] Provider initialization failed: ${config.id}`,
          error
        );
      }
    }

    return registry;
  }

  // ========================================
  // Create Default Configurations
  // ========================================

  static getDefaultConfigs(): AIProviderConfig[] {
    return [
      {
        id: "gemini",
        name: "Google Gemini",
        baseUrl:
          "https://generativelanguage.googleapis.com/v1beta",
        apiKey: process.env.GEMINI_API_KEY,
        model:
          process.env.GEMINI_MODEL ??
          "gemini-2.5-flash",
        enabled: Boolean(process.env.GEMINI_API_KEY),
      },

      {
        id: "groq",
        name: "Groq",
        baseUrl:
          "https://api.groq.com/openai/v1",
        apiKey: process.env.GROQ_API_KEY,
        model:
          process.env.GROQ_MODEL ??
          "llama-3.3-70b-versatile",
        enabled: Boolean(process.env.GROQ_API_KEY),
      },

      {
        id: "ollama",
        name: "Ollama",
        baseUrl:
          (process.env.LOCAL_AI_URL ??
            "http://127.0.0.1:11434/v1"),
        model:
          process.env.LOCAL_AI_MODEL ??
          "llama3.2",
        enabled: true,
      },

      {
        id: "openai",
        name: "OpenAI",
        baseUrl:
          "https://api.openai.com/v1",
        apiKey: process.env.OPENAI_API_KEY,
        model:
          process.env.OPENAI_MODEL ??
          "gpt-4.1-mini",
        enabled: Boolean(process.env.OPENAI_API_KEY),
      },
    ];
  }
}
