
import {
  BaseAIProvider,
  AIProviderConfig,
  AIProviderInfo,
  AIProviderRequest,
  AIProviderResponse,
  AIProviderType,
} from "../AIProvider";

// ==========================================
// AKURA - Gemini Provider
// ==========================================

interface GeminiResponse {
  responseId?: string;

  modelVersion?: string;

  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
      role?: string;
    };

    finishReason?: string;
  }>;

  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };

  error?: {
    message?: string;
    status?: string;
  };
}

interface GeminiModelsResponse {
  models?: Array<{
    name: string;
    displayName?: string;
    supportedGenerationMethods?: string[];
  }>;
}

export class GeminiProvider extends BaseAIProvider {
  readonly id: AIProviderType = "gemini";

  readonly info: AIProviderInfo = {
    id: "gemini",
    name: "Google Gemini",
    models: [
      "gemini-2.5-flash",
      "gemini-2.5-pro",
    ],
    requiresApiKey: true,
    supportsStreaming: false,
    supportsTools: false,
  };

  private readonly apiBaseUrl =
    "https://generativelanguage.googleapis.com/v1beta";

  // ========================================
  // Initialize
  // ========================================

  override async initialize(
    config: AIProviderConfig
  ): Promise<void> {
    if (config.id !== "gemini") {
      throw new Error(
        "Invalid Gemini configuration."
      );
    }

    if (!config.apiKey?.trim()) {
      throw new Error(
        "Gemini API key is required."
      );
    }

    await super.initialize(config);
  }

  // ========================================
  // Generate Content
  // ========================================

  override async generate(
    request: AIProviderRequest
  ): Promise<AIProviderResponse> {
    this.ensureInitialized();

    const model =
      request.model ?? this.config.model;

    const systemMessage = request.messages.find(
      (message) => message.role === "system"
    );

    const contents = request.messages
      .filter(
        (message) => message.role !== "system"
      )
      .map((message) => ({
        role:
          message.role === "assistant"
            ? "model"
            : "user",

        parts: [
          {
            text: message.content,
          },
        ],
      }));

    if (contents.length === 0) {
      throw new Error(
        "At least one user or assistant message is required."
      );
    }

    const url =
      `${this.apiBaseUrl}/models/` +
      `${encodeURIComponent(model)}:generateContent`;

    const response = await fetch(url, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.config.apiKey!,
      },

      body: JSON.stringify({
        ...(systemMessage
          ? {
              systemInstruction: {
                parts: [
                  {
                    text: systemMessage.content,
                  },
                ],
              },
            }
          : {}),

        contents,

        generationConfig: {
          temperature:
            request.temperature ?? 0.7,

          maxOutputTokens:
            request.maxTokens ?? 4096,
        },
      }),

      signal: AbortSignal.any([
        ...(request.signal
          ? [request.signal]
          : []),

        AbortSignal.timeout(
          this.config.timeout ?? 30000
        ),
      ]),
    });

    const data =
      await response.json() as GeminiResponse;

    if (!response.ok) {
      throw new Error(
        data.error?.message ??
        `Gemini API error: ${response.status}`
      );
    }

    const candidate = data.candidates?.[0];

    const content =
      candidate?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";

    if (!content.trim()) {
      throw new Error(
        `Gemini returned no text. Finish reason: ${
          candidate?.finishReason ?? "unknown"
        }`
      );
    }

    return this.createResponse(
      content,
      data.modelVersion ?? model,
      {
        promptTokens:
          data.usageMetadata?.promptTokenCount,

        completionTokens:
          data.usageMetadata?.candidatesTokenCount,

        totalTokens:
          data.usageMetadata?.totalTokenCount,
      }
    );
  }

  // ========================================
  // Availability
  // ========================================

  override async isAvailable(): Promise<boolean> {
    if (!this.initialized) {
      return false;
    }

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/models?pageSize=1`,
        {
          headers: {
            "x-goog-api-key": this.config.apiKey!,
          },

          signal: AbortSignal.timeout(5000),
        }
      );

      return response.ok;
    } catch {
      return false;
    }
  }

  // ========================================
  // Get Available Models
  // ========================================

  async getAvailableModels(): Promise<string[]> {
    this.ensureInitialized();

    const response = await fetch(
      `${this.apiBaseUrl}/models?pageSize=100`,
      {
        headers: {
          "x-goog-api-key": this.config.apiKey!,
        },

        signal: AbortSignal.timeout(10000),
      }
    );

    const data =
      await response.json() as GeminiModelsResponse;

    if (!response.ok) {
      throw new Error(
        "Unable to retrieve Gemini models."
      );
    }

    return (data.models ?? [])
      .filter((model) =>
        model.supportedGenerationMethods?.includes(
          "generateContent"
        )
      )
      .map((model) =>
        model.name.replace("models/", "")
      );
  }
}
