
/**
 * AKURA Configuration Module
 *
 * Central entry point for application configuration.
 */

// Environment configuration
export {
  ENV,
  validateEnvironment,
  printEnvironmentStatus,
} from "./env";

export type {
  AIEngineMode,
  CloudProvider,
} from "./env";

// Security configuration
export {
  SECURITY_POLICY,
  isAllowedExternalURL,
  isRequestSizeAllowed,
  canOpenDevTools,
  isAllowedIPCChannel,
} from "./security";

export type {
  SecurityPolicy,
} from "./security";
