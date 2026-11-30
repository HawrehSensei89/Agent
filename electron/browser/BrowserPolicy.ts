import { isIP } from "node:net";

export class BrowserPolicy {
  private static isPrivateIPv4(host: string): boolean {
    const parts = host.split(".").map(Number);

    if (
      parts.length !== 4 ||
      parts.some((part) =>
        !Number.isInteger(part) ||
        part < 0 ||
        part > 255
      )
    ) {
      return false;
    }

    const [a, b] = parts;

    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }

  private static isPrivateIPv6(host: string): boolean {
    const normalized = host.toLowerCase();

    return (
      normalized === "::" ||
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80:") ||
      normalized.startsWith("::ffff:127.") ||
      normalized.startsWith("::ffff:10.") ||
      normalized.startsWith("::ffff:192.168.")
    );
  }

  static validateUrl(rawUrl: string): URL {
    if (
      typeof rawUrl !== "string" ||
      rawUrl.length === 0 ||
      rawUrl.length > 2048
    ) {
      throw new Error("Invalid URL.");
    }

    let url: URL;

    try {
      url = new URL(rawUrl);
    } catch {
      throw new Error("The URL format is invalid.");
    }

    if (url.protocol !== "https:") {
      throw new Error("Only HTTPS addresses are allowed.");
    }

    if (url.username || url.password) {
      throw new Error("URLs containing credentials are not allowed.");
    }

    if (url.port && url.port !== "443") {
      throw new Error("Custom ports are not allowed.");
    }

    const hostname = url.hostname
      .toLowerCase()
      .replace(/^\[|\]$/g, "");

    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal")
    ) {
      throw new Error("Local network addresses are not allowed.");
    }

    const ipVersion = isIP(hostname);

    if (ipVersion === 4 && this.isPrivateIPv4(hostname)) {
      throw new Error("Private IP addresses are not allowed.");
    }

    if (ipVersion === 6 && this.isPrivateIPv6(hostname)) {
      throw new Error("Private IP addresses are not allowed.");
    }

    return url;
  }
}