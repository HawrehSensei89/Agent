
import { randomUUID } from "node:crypto";

// ==========================================
// AKURA - AI Manager
// ==========================================

type AIProvider = "gemini" | "groq" | "local";

type AIMode = "cloud" | "local" | "both";

interface AIManagerConfig {
  mode?: AIMode;
  timeout?: number;
  maxRetries?: number;
}

interface AIMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface AIResult {
  id: string;
  content: string;
  model: string;
  provider: AIProvider;
  timestamp: number;
}

interface ProviderConfig {
  name: AIProvider;
  model: string;
  apiKey?: string;
  baseUrl: string;
}

interface ProviderResponse {
  content: string;
  model: string;
}

// ==========================================
// AI MANAGER CLASS
// ==========================================

export class AIManager {
  private mode: AIMode;
  private timeout: number;
  private maxRetries: number;

  private conversationHistory: AIMessage[] = [];

  private providers: Record<AIProvider, ProviderConfig>;

  constructor(config: AIManagerConfig = {}) {
    this.mode =
      config.mode ??
      (process.env.AKURA_AI_MODE as AIMode) ??
      "both";

    this.timeout = config.timeout ?? 30000;
    this.maxRetries = config.maxRetries ?? 1;

    this.providers = {
      gemini: {
        name: "gemini",
        model:
          process.env.GEMINI_MODEL ??
          "gemini-2.5-flash",
        apiKey: process.env.GEMINI_API_KEY,
        baseUrl:
          "https://generativelanguage.googleapis.com/v1beta",
      },

      groq: {
        name: "groq",
        model:
          process.env.GROQ_MODEL ??
          "llama-3.3-70b-versatile",
        apiKey: process.env.GROQ_API_KEY,
        baseUrl: "https://api.groq.com/openai/v1",
      },

      local: {
        name: "local",
        model:
          process.env.LOCAL_AI_MODEL ??
          "llama3.2",
        baseUrl:
          process.env.LOCAL_AI_URL ??
          "http://127.0.0.1:11434/v1",
      },
    };
  }

  // ========================================
  // Main Message Handler
  // ========================================

  async sendMessage(message: string): Promise<AIResult> {
    if (!message.trim()) {
      throw new Error("Message cannot be empty.");
    }

    const userMessage: AIMessage = {
      role: "user",
      content: message,
    };

    const messages = [
      ...this.conversationHistory,
      userMessage,
    ];

    const providers = this.getProviderPriority();

    let lastError: unknown;

    for (const provider of providers) {
      for (
        let attempt = 0;
        attempt <= this.maxRetries;
        attempt++
      ) {
        try {
          const response = await this.executeProvider(
            provider,
            messages
          );

          const result: AIResult = {
            id: randomUUID(),
            content: response.content,
            model: response.model,
            provider,
            timestamp: Date.now(),
          };

          this.conversationHistory.push(
            userMessage,
            {
              role: "assistant",
              content: response.content,
            }
          );

          return result;
        } catch (error) {
          lastError = error;

          console.error(
            `[AKURA AI] ${provider} failed:`,
            error
          );
        }
      }
    }

    throw new Error(
      `All AI providers failed: ${
        lastError instanceof Error
          ? lastError.message
          : "Unknown error"
      }`
    );
  }

  // ========================================
  // Provider Priority
  // ========================================

  private getProviderPriority(): AIProvider[] {
    switch (this.mode) {
      case "cloud":
        return [
          this.getCloudProvider(),
        ];

      case "local":
        return ["local"];

      case "both":
      default:
        return [
          this.getCloudProvider(),
          "local",
        ];
    }
  }

  private getCloudProvider(): AIProvider {
    const preferred =
      process.env.AKURA_CLOUD_PROVIDER;

    if (preferred === "groq") {
      return "groq";
    }

    return "gemini";
  }

  // ========================================
  // Provider Dispatcher
  // ========================================

  private async executeProvider(
    provider: AIProvider,
    messages: AIMessage[]
  ): Promise<ProviderResponse> {
    switch (provider) {
      case "gemini":
        return this.callGemini(messages);

      case "groq":
        return this.callOpenAICompatible("groq", messages);

      case "local":
        return this.callOpenAICompatible("local", messages);

      default:
        throw new Error("Unsupported AI provider.");
    }
  }

  // ========================================
  // Google Gemini
  // ========================================

  private async callGemini(
    messages: AIMessage[]
  ): Promise<ProviderResponse> {
    const config = this.providers.gemini;

    if (!config.apiKey) {
      throw new Error("Gemini API key is missing.");
    }

    const systemInstruction = messages.find(
      (message) => message.role === "system"
    );

    const contents = messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        role:
          message.role === "assistant"
            ? "model"
            : "user",
        parts: [{ text: message.content }],
      }));

    const response = await this.fetchWithTimeout(
      `${config.baseUrl}/models/${config.model}:generateContent?key=${encodeURIComponent(config.apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(systemInstruction
            ? {
                systemInstruction: {
                  parts: [
                    { text: systemInstruction.content },
                  ],
                },
              }
            : {}),
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4096,
          },
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message ??
          "Gemini request failed."
      );
    }

    const content =
      data.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text ?? "")
        .join("") ?? "";

    if (!content) {
      throw new Error("Gemini returned an empty response.");
    }

    return {
      content,
      model: config.model,
    };
  }

  // ========================================
  // Groq + Local AI
  // ========================================

  private async callOpenAICompatible(
    provider: "groq" | "local",
    messages: AIMessage[]
  ): Promise<ProviderResponse> {
    const config = this.providers[provider];

    if (provider === "groq" && !config.apiKey) {
      throw new Error("Groq API key is missing.");
    }

    const response = await this.fetchWithTimeout(
      `${config.baseUrl}/chat/completions`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",

          ...(config.apiKey
            ? {
                Authorization: `Bearer ${config.apiKey}`,
              }
            : {}),
        },

        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: 0.7,
          max_tokens: 4096,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message ??
          `${provider} request failed.`
      );
    }

    const content =
      data.choices?.[0]?.message?.content;

    if (typeof content !== "string" || !content) {
      throw new Error(
        `${provider} returned an empty response.`
      );
    }

    return {
      content,
      model: data.model ?? config.model,
    };
  }

  // ========================================
  // HTTP Timeout Handler
  // ========================================

  private async fetchWithTimeout(
    url: string,
    options: RequestInit
  ): Promise<Response> {
    const controller = new AbortController();

    const timeoutId = setTimeout(
      () => controller.abort(),
      this.timeout
    );

    try {
      return await fetch(url, {
        ...options,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ========================================
  // Model Information
  // ========================================

  getModels(): AIModel[] {
    return [
      {
        id: this.providers.gemini.model,
        name: "Gemini",
        provider: "Google",
        type: "cloud",
        available: Boolean(
          this.providers.gemini.apiKey
        ),
      },

      {
        id: this.providers.groq.model,
        name: "Groq",
        provider: "Groq",
        type: "cloud",
        available: Boolean(
          this.providers.groq.apiKey
        ),
      },

      {
        id: this.providers.local.model,
        name: "Local AI",
        provider: "Ollama",
        type: "local",
        available: true,
      },
    ];
  }

  // ========================================
  // Conversation Management
  // ========================================

  clearHistory(): void {
    this.conversationHistory = [];
  }

  getHistory(): AIMessage[] {
    return [...this.conversationHistory];
  }

  setMode(mode: AIMode): void {
    this.mode = mode;
  }

  getMode(): AIMode {
    return this.mode;
  }
}
