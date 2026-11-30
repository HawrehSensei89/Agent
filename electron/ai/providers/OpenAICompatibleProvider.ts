
import {
  BaseAIProvider,
  AIProviderConfig,
  AIProviderInfo,
  AIProviderRequest,
  AIProviderResponse,
  AIProviderType,
} from "../AIProvider";

// ==========================================
// AKURA - OpenAI Compatible Provider
// ==========================================

interface OpenAIChatResponse {
  id?: string;
  model?: string;

  choices?: Array<{
    message?: {
      content?: string | Array<{
        type?: string;
        text?: string;
      }>;
    };

    finish_reason?: string;
  }>;

  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };

  error?: {
    message?: string;
    type?: string;
  };
}

interface OpenAIModelResponse {
  data?: Array<{
    id: string;
    owned_by?: string;
  }>;
}

export class OpenAICompatibleProvider
  extends BaseAIProvider
{
  readonly id: AIProviderType;

  readonly info: AIProviderInfo;

  private controller: AbortController | null = null;

  constructor(
    providerId: "openai" | "groq" | "ollama"
  ) {
    super();

    this.id = providerId;

    const providers: Record<
      "openai" | "groq" | "ollama",
      AIProviderInfo
    > = {
      openai: {
        id: "openai",
        name: "OpenAI",
        models: ["gpt-4.1-mini"],
        requiresApiKey: true,
        supportsStreaming: false,
        supportsTools: false,
      },

      groq: {
        id: "groq",
        name: "Groq",
        models: ["llama-3.3-70b-versatile"],
        requiresApiKey: true,
        supportsStreaming: false,
        supportsTools: false,
      },

      ollama: {
        id: "ollama",
        name: "Ollama",
        models: ["llama3.2"],
        requiresApiKey: false,
        supportsStreaming: false,
        supportsTools: false,
      },
    };

    this.info = providers[providerId];
  }

  // ========================================
  // Initialize Provider
  // ========================================

  override async initialize(
    config: AIProviderConfig
  ): Promise<void> {
    if (
      config.id !== this.id
    ) {
      throw new Error(
        "Provider configuration mismatch."
      );
    }

    await super.initialize(config);
  }

  // ========================================
  // Generate AI Response
  // ========================================

  override async generate(
    request: AIProviderRequest
  ): Promise<AIProviderResponse> {
    this.ensureInitialized();

    if (!request.messages.length) {
      throw new Error("Messages are required.");
    }

    const endpoint =
      `${this.config.baseUrl.replace(/\/+$/, "")}` +
      "/chat/completions";

    this.controller = new AbortController();

    const signal = request.signal
      ? AbortSignal.any([
          request.signal,
          this.controller.signal,
        ])
      : this.controller.signal;

    try {
      const response = await fetch(endpoint, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",

          ...(this.config.apiKey
            ? {
                Authorization:
                  `Bearer ${this.config.apiKey}`,
              }
            : {}),
        },

        body: JSON.stringify({
          model:
            request.model ?? this.config.model,

          messages: request.messages,

          temperature:
            request.temperature ?? 0.7,

          max_tokens:
            request.maxTokens ?? 4096,

          stream: false,
        }),

        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(
            this.config.timeout ?? 30000
          ),
        ]),
      });

      const data =
        await response.json() as OpenAIChatResponse;

      if (!response.ok) {
        throw new Error(
          data.error?.message ??
          `Provider request failed (${response.status}).`
        );
      }

      const rawContent =
        data.choices?.[0]?.message?.content;

      const content =
        typeof rawContent === "string"
          ? rawContent
          : Array.isArray(rawContent)
            ? rawContent
                .filter((part) => part.type === "text")
                .map((part) => part.text ?? "")
                .join("")
            : "";

      if (!content.trim()) {
        throw new Error(
          "Provider returned an empty response."
        );
      }

      return this.createResponse(
        content,
        data.model ?? this.config.model,
        {
          promptTokens:
            data.usage?.prompt_tokens,

          completionTokens:
            data.usage?.completion_tokens,

          totalTokens:
            data.usage?.total_tokens,
        }
      );
    } finally {
      this.controller = null;
    }
  }

  // ========================================
  // Availability Check
  // ========================================

  override async isAvailable(): Promise<boolean> {
    if (!this.initialized) {
      return false;
    }

    const endpoint =
      `${this.config.baseUrl.replace(/\/+$/, "")}` +
      "/models";

    try {
      const response = await fetch(endpoint, {
        headers: {
          ...(this.config.apiKey
            ? {
                Authorization:
                  `Bearer ${this.config.apiKey}`,
              }
            : {}),
        },

        signal: AbortSignal.timeout(5000),
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  // ========================================
  // Retrieve Available Models
  // ========================================

  async getAvailableModels(): Promise<string[]> {
    this.ensureInitialized();

    const endpoint =
      `${this.config.baseUrl.replace(/\/+$/, "")}` +
      "/models";

    const response = await fetch(endpoint, {
      headers: {
        ...(this.config.apiKey
          ? {
              Authorization:
                `Bearer ${this.config.apiKey}`,
            }
          : {}),
      },

      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(
        "Unable to retrieve models."
      );
    }

    const data =
      await response.json() as OpenAIModelResponse;

    return (data.data ?? []).map(
      (model) => model.id
    );
  }

  // ========================================
  // Cancel Current Request
  // ========================================

  cancel(): void {
    this.controller?.abort();
    this.controller = null;
  }

  override async dispose(): Promise<void> {
    this.cancel();
    await super.dispose();
  }
}
