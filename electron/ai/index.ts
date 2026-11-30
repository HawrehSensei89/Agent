
// Core AI architecture
export {
  AIProviderRegistry,
  BaseAIProvider,
  AI_PROVIDER_CATALOG,
  createProviderConfig,
} from "./AIProvider";

export type {
  AIProviderType,
  AIMessageRole,
  AIProviderMessage,
  AIProviderRequest,
  AIProviderResponse,
  AIProviderInfo,
  AIProviderConfig,
  IAIProvider,
} from "./AIProvider";

// AI service
export {
  AIService,
} from "./AIService";

export type {
  AIServiceMode,
  AIModel,
  AIServiceResponse,
  AIServiceOptions,
} from "./AIService";

// Provider factory
export {
  ProviderFactory,
} from "./ProviderFactory";

// Providers
export {
  OpenAICompatibleProvider,
} from "./providers/OpenAICompatibleProvider";

export {
  GeminiProvider,
} from "./providers/GeminiProvider";

// Legacy AI manager
export {
  AIManager,
} from "./AIManager";
