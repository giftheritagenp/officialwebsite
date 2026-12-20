type ErrorMetadata = {
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
  cause?: unknown;
};

/** Only safe, scalar error metadata belongs in checkout logs. In particular,
 * never log Payload's raw error object: it can contain the submitted customer
 * data, addresses, receipt metadata, or a storage provider's response body. */
export function orderSaveErrorLog(
  error: unknown,
  privateValues: readonly (string | null | undefined)[],
): Record<string, string | number> {
  const redact = (value: unknown): string => {
    let text = value instanceof Error ? value.message : String(value);
    const secrets = privateValues
      .filter((item): item is string => typeof item === "string" && item.length > 0)
      .sort((a, b) => b.length - a.length);
    for (const secret of secrets) text = text.split(secret).join("[redacted]");
    // Also cover a normalized/encoded email that differs from the exact input.
    text = text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[redacted-email]");
    return text.slice(0, 4000);
  };

  const metadata = (typeof error === "object" && error !== null ? error : {}) as ErrorMetadata;
  const result: Record<string, string | number> = {
    name: error instanceof Error ? error.name : "UnknownError",
    message: redact(error),
  };

  for (const key of ["code", "status", "statusCode"] as const) {
    const value = metadata[key];
    if (typeof value === "string" || typeof value === "number") result[key] = value;
  }
  if (error instanceof Error && error.stack) result.stack = redact(error.stack);
  if (metadata.cause != null) result.cause = redact(metadata.cause);
  return result;
}
