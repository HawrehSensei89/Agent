
/**
 * AKURA Security Module
 *
 * Central entry point for security features.
 */

// Permission Manager
export {
  PermissionManager,
} from "./PermissionManager";

export type {
  Permission,
  PermissionDecision,
  PermissionRequest,
  PermissionRecord,
  PermissionManagerOptions,
} from "./PermissionManager";

// Security Manager
export {
  SecurityManager,
} from "./SecurityManager";

export type {
  SecurityManagerOptions,
  SecurityCheckResult,
} from "./SecurityManager";

// Audit Logger
export {
  AuditLogger,
} from "./AuditLogger";

export type {
  AuditLevel,
  AuditEventType,
  AuditEvent,
  AuditLoggerOptions,
} from "./AuditLogger";

// Rate Limiter
export {
  RateLimiter,
} from "./RateLimiter";

export type {
  RateLimiterOptions,
  RateLimitResult,
} from "./RateLimiter";

// Request Validator
export {
  RequestValidator,
} from "./RequestValidator";

export type {
  ValidationType,
  ValidationRule,
  ValidationSchema,
  ValidationError,
  ValidationResult,
  RequestValidatorOptions,
} from "./RequestValidator";

// Input Sanitizer
export {
  InputSanitizer,
} from "./InputSanitizer";

export type {
  SanitizerOptions,
  SanitizerResult,
} from "./InputSanitizer";

// Security configuration
export {
  SECURITY_POLICY,
  isAllowedExternalURL,
  isRequestSizeAllowed,
  canOpenDevTools,
  isAllowedIPCChannel,
} from "../config/security";

export type {
  SecurityPolicy,
} from "../config/security";
