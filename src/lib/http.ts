export interface ApiValidationIssue {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ApiValidationIssue[];
  };
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: ApiValidationIssue[];
  requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiValidationIssue[],
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: BodyInit | null;
  json?: unknown;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "code" in value.error &&
    "message" in value.error &&
    typeof value.error.code === "string" &&
    typeof value.error.message === "string"
  );
}

// Thin typed fetch wrapper aligned with src/lib/api.server.ts responses.
export async function apiFetch<T>(
  input: string,
  { json, headers: initHeaders, body, ...init }: ApiFetchOptions = {},
): Promise<T> {
  const headers = new Headers(initHeaders);
  headers.set("Accept", "application/json");
  let payload = body;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(json);
  }

  let response: Response;
  try {
    response = await fetch(input, {
      credentials: "same-origin",
      ...init,
      headers,
      body: payload,
    });
  } catch {
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Could not reach the server. Check your connection and try again.",
    );
  }

  const requestId = response.headers.get("x-request-id") ?? undefined;

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const parsed: unknown = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    if (isApiErrorBody(parsed)) {
      throw new ApiClientError(
        response.status,
        parsed.error.code,
        parsed.error.message,
        parsed.error.details,
        requestId,
      );
    }
    throw new ApiClientError(
      response.status,
      "HTTP_ERROR",
      `Request failed with status ${response.status}.`,
      undefined,
      requestId,
    );
  }

  return parsed as T;
}
