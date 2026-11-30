
import "dotenv/config";

export type AIEngineMode = "cloud" | "local" | "both";

export type CloudProvider =
  | "gemini"
  | "groq"
  | "openai";

function getString(
  key: string,
  fallback = ""
): string {
  const value = process.env[key];

  return value?.trim() || fallback;
}

function getNumber(
  key: string,
  fallback: number
): number {
  const value = Number(process.env[key]);

  return Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function getBoolean(
  key: string,
  fallback: boolean
): boolean {
  const value = process.env[key]?.toLowerCase();

  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;

  return fallback;
}

function getEnum<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T
): T {
  const value = process.env[key];

  return allowed.includes(value as T)
    ? (value as T)
    : fallback;
}

export const ENV = Object.freeze({
  app: {
    name: getString("AKURA_APP_NAME", "AKURA"),
    environment: getString("NODE_ENV", "development"),
    port: getNumber("PORT", 5173),
    isDevelopment:
      getString("NODE_ENV", "development") !== "production",
  },

  ai: {
    mode: getEnum<AIEngineMode>(
      "AKURA_AI_MODE",
      ["cloud", "local", "both"],
      "both"
    ),

    cloudProvider: getEnum<CloudProvider>(
      "AKURA_CLOUD_PROVIDER",
      ["gemini", "groq", "openai"],
      "gemini"
    ),

    maxHistoryMessages: getNumber(
      "AKURA_MAX_HISTORY",
      30
    ),

    timeout: getNumber(
      "AKURA_AI_TIMEOUT",
      30000
    ),

    retryAttempts: getNumber(
      "AKURA_AI_RETRY_ATTEMPTS",
      2
    ),

    gemini: {
      apiKey: getString("GEMINI_API_KEY"),
      model: getString(
        "GEMINI_MODEL",
        "gemini-2.5-flash"
      ),
    },

    groq: {
      apiKey: getString("GROQ_API_KEY"),
      model: getString(
        "GROQ_MODEL",
        "llama-3.3-70b-versatile"
      ),
    },

    openai: {
      apiKey: getString("OPENAI_API_KEY"),
      model: getString(
        "OPENAI_MODEL",
        "gpt-4.1-mini"
      ),
      baseURL: getString(
        "OPENAI_BASE_URL",
        "https://api.openai.com/v1"
      ),
    },

    local: {
      baseURL: getString(
        "LOCAL_AI_URL",
        "http://127.0.0.1:11434/v1"
      ),

      model: getString(
        "LOCAL_AI_MODEL",
        "llama3.2"
      ),
    },
  },

  security: {
    allowExternalLinks: getBoolean(
      "AKURA_ALLOW_EXTERNAL_LINKS",
      true
    ),

    enableDevTools: getBoolean(
      "AKURA_ENABLE_DEVTOOLS",
      false
    ),

    maxRequestSize: getNumber(
      "AKURA_MAX_REQUEST_SIZE",
      1024 * 1024
    ),
  },

  logging: {
    level: getEnum(
      "AKURA_LOG_LEVEL",
      ["debug", "info", "warn", "error"] as const,
      "info"
    ),

    enableFileLogging: getBoolean(
      "AKURA_FILE_LOGGING",
      true
    ),
  },
});

export function validateEnvironment(): string[] {
  const errors: string[] = [];

  if (
    ENV.ai.mode === "cloud" &&
    !ENV.ai.gemini.apiKey &&
    !ENV.ai.groq.apiKey &&
    !ENV.ai.openai.apiKey
  ) {
    errors.push(
      "Cloud mode requires at least one configured cloud AI API key."
    );
  }

  // In "both" mode, cloud credentials are optional: Ollama remains a
  // valid fallback provider and the application must still be able to start.
  // Provider availability is checked by AIService at runtime.

  if (
    ENV.ai.mode === "local" &&
    !ENV.ai.local.baseURL
  ) {
    errors.push(
      "Local AI mode requires a local AI server URL."
    );
  }

  return errors;
}

export function printEnvironmentStatus(): void {
  console.log("================================");
  console.log("          AKURA CONFIG");
  console.log("================================");

  console.log("Environment:", ENV.app.environment);
  console.log("AI Mode:", ENV.ai.mode);
  console.log("Cloud Provider:", ENV.ai.cloudProvider);
  console.log("Local AI URL:", ENV.ai.local.baseURL);
  console.log("Local AI Model:", ENV.ai.local.model);

  console.log(
    "Gemini API:",
    ENV.ai.gemini.apiKey ? "Configured" : "Not configured"
  );

  console.log(
    "Groq API:",
    ENV.ai.groq.apiKey ? "Configured" : "Not configured"
  );

  console.log(
    "OpenAI API:",
    ENV.ai.openai.apiKey ? "Configured" : "Not configured"
  );

  console.log("================================");
}
