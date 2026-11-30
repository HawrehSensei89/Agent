
export interface SanitizerOptions {
  maxLength?: number;
  trim?: boolean;
  normalizeUnicode?: boolean;
  allowNewLines?: boolean;
  allowTabs?: boolean;
}

export interface SanitizerResult {
  success: boolean;
  value: string;
  errors: string[];
}

export class InputSanitizer {
  private readonly defaultMaxLength = 10000;

  sanitizeText(
    input: unknown,
    options: SanitizerOptions = {}
  ): SanitizerResult {
    const errors: string[] = [];

    if (typeof input !== "string") {
      return {
        success: false,
        value: "",
        errors: ["Input must be a string."],
      };
    }

    const maxLength =
      options.maxLength ?? this.defaultMaxLength;

    if (!Number.isInteger(maxLength) || maxLength < 1) {
      return {
        success: false,
        value: "",
        errors: ["Invalid maximum length."],
      };
    }

    let value = input;

    if (options.normalizeUnicode !== false) {
      value = value.normalize("NFC");
    }

    // Normalize line endings.
    value = value.replace(/\r\n?/g, "\n");

    // Remove null bytes and unwanted control characters.
    value = value.replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
      ""
    );

    if (options.allowNewLines === false) {
      value = value.replace(/\n/g, " ");
    }

    if (options.allowTabs === false) {
      value = value.replace(/\t/g, " ");
    }

    if (options.trim !== false) {
      value = value.trim();
    }

    if (value.length > maxLength) {
      value = value.slice(0, maxLength);
      errors.push("Input exceeded maximum length.");
    }

    return {
      success: true,
      value,
      errors,
    };
  }

  /**
   * Escape text before inserting it into an HTML context.
   * Prefer textContent in the renderer whenever possible.
   */
  escapeHTML(input: string): string {
    return input.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };

      return entities[character];
    });
  }

  sanitizeFileName(input: unknown): SanitizerResult {
    if (typeof input !== "string") {
      return {
        success: false,
        value: "",
        errors: ["Filename must be a string."],
      };
    }

    let value = input.normalize("NFC");

    value = value
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
      .replace(/^\.+/, "")
      .replace(/[. ]+$/g, "")
      .trim();

    value = value.slice(0, 120);

    if (!value) {
      return {
        success: false,
        value: "",
        errors: ["Invalid filename."],
      };
    }

    return {
      success: true,
      value,
      errors: [],
    };
  }
}
