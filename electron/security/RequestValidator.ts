
export type ValidationType =
  | "string"
  | "number"
  | "boolean"
  | "object"
  | "array";

export interface ValidationRule {
  type: ValidationType;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  allowedValues?: readonly unknown[];
  custom?: (value: unknown) => boolean;
}

export type ValidationSchema = Record<
  string,
  ValidationRule
>;

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult<T = unknown> {
  valid: boolean;
  data?: T;
  errors: ValidationError[];
}

export interface RequestValidatorOptions {
  rejectUnknownFields?: boolean;
  maxFields?: number;
}

export class RequestValidator {
  private rejectUnknownFields: boolean;
  private maxFields: number;

  constructor(options: RequestValidatorOptions = {}) {
    this.rejectUnknownFields =
      options.rejectUnknownFields ?? true;

    this.maxFields = options.maxFields ?? 50;
  }

  /**
   * Validate an object against a schema.
   */
  validate<T extends Record<string, unknown>>(
    input: unknown,
    schema: ValidationSchema
  ): ValidationResult<T> {
    const errors: ValidationError[] = [];

    if (
      input === null ||
      typeof input !== "object" ||
      Array.isArray(input)
    ) {
      return {
        valid: false,
        errors: [{
          field: "root",
          message: "Input must be an object.",
        }],
      };
    }

    const data = input as Record<string, unknown>;
    const schemaFields = Object.keys(schema);
    const inputFields = Object.keys(data);

    if (schemaFields.length > this.maxFields) {
      return {
        valid: false,
        errors: [{
          field: "root",
          message: "Schema contains too many fields.",
        }],
      };
    }

    if (inputFields.length > this.maxFields) {
      return {
        valid: false,
        errors: [{
          field: "root",
          message: "Input contains too many fields.",
        }],
      };
    }

    // Reject fields that are not in the schema.
    if (this.rejectUnknownFields) {
      for (const field of inputFields) {
        if (!(field in schema)) {
          errors.push({
            field,
            message: "Unknown field.",
          });
        }
      }
    }

    // Validate every declared field.
    for (const [field, rule] of Object.entries(schema)) {
      const value = data[field];

      if (value === undefined || value === null) {
        if (rule.required) {
          errors.push({
            field,
            message: "This field is required.",
          });
        }

        continue;
      }

      const typeValid = this.checkType(
        value,
        rule.type
      );

      if (!typeValid) {
        errors.push({
          field,
          message: `Expected type ${rule.type}.`,
        });

        continue;
      }

      if (typeof value === "string") {
        if (
          rule.minLength !== undefined &&
          value.length < rule.minLength
        ) {
          errors.push({
            field,
            message: `Minimum length is ${rule.minLength}.`,
          });
        }

        if (
          rule.maxLength !== undefined &&
          value.length > rule.maxLength
        ) {
          errors.push({
            field,
            message: `Maximum length is ${rule.maxLength}.`,
          });
        }

        if (
          rule.pattern &&
          !rule.pattern.test(value)
        ) {
          errors.push({
            field,
            message: "Invalid string format.",
          });
        }
      }

      if (typeof value === "number") {
        if (!Number.isFinite(value)) {
          errors.push({
            field,
            message: "Number must be finite.",
          });
          continue;
        }

        if (
          rule.min !== undefined &&
          value < rule.min
        ) {
          errors.push({
            field,
            message: `Minimum value is ${rule.min}.`,
          });
        }

        if (
          rule.max !== undefined &&
          value > rule.max
        ) {
          errors.push({
            field,
            message: `Maximum value is ${rule.max}.`,
          });
        }
      }

      if (
        rule.allowedValues &&
        !rule.allowedValues.includes(value)
      ) {
        errors.push({
          field,
          message: "Value is not allowed.",
        });
      }

      if (rule.custom) {
        try {
          if (!rule.custom(value)) {
            errors.push({
              field,
              message: "Custom validation failed.",
            });
          }
        } catch {
          errors.push({
            field,
            message: "Custom validation threw an error.",
          });
        }
      }
    }

    if (errors.length > 0) {
      return {
        valid: false,
        errors,
      };
    }

    // Return only declared fields.
    const sanitizedData: Record<string, unknown> = {};

    for (const field of schemaFields) {
      if (field in data) {
        sanitizedData[field] = data[field];
      }
    }

    return {
      valid: true,
      data: sanitizedData as T,
      errors: [],
    };
  }

  /**
   * Validate a single value.
   */
  validateValue(
    value: unknown,
    rule: ValidationRule
  ): ValidationResult {
    const result = this.validate(
      { value },
      { value: rule }
    );

    return result;
  }

  /**
   * Validate a plain text message.
   */
  validateMessage(
    message: unknown,
    maxLength = 10000
  ): ValidationResult<{ message: string }> {
    return this.validate<{ message: string }>(
      { message },
      {
        message: {
          type: "string",
          required: true,
          minLength: 1,
          maxLength,
          custom: (value) =>
            typeof value === "string" &&
            value.trim().length > 0,
        },
      }
    );
  }

  private checkType(
    value: unknown,
    type: ValidationType
  ): boolean {
    switch (type) {
      case "string":
        return typeof value === "string";

      case "number":
        return (
          typeof value === "number" &&
          Number.isFinite(value)
        );

      case "boolean":
        return typeof value === "boolean";

      case "array":
        return Array.isArray(value);

      case "object":
        return (
          typeof value === "object" &&
          value !== null &&
          !Array.isArray(value)
        );

      default:
        return false;
    }
  }
}
