/**
 * Result type for JSON parsing operations.
 * Allows callers to distinguish between success and failure without exposing response data.
 */
type JsonParseResult =
  | { success: true; data: Record<string, unknown> }
  | { success: false; error: string };

const SAFE_JSON_PARSE_ERROR = 'Response body was not valid JSON';

/**
 * Parses JSON from a Response object with Result type pattern.
 * Returns a fixed message on failure. Native parser messages can contain a
 * preview of the response body, so they must not be exposed or recorded.
 *
 * @param response - The fetch Response object to parse
 * @returns Result object with parsed data or error message
 */
export async function parseJsonResponse(response: Response): Promise<JsonParseResult> {
  try {
    const data = await response.json();
    return { success: true, data };
  } catch {
    return { success: false, error: SAFE_JSON_PARSE_ERROR };
  }
}

import type { CallToolResult } from '@modelcontextprotocol/server';

/**
 * Creates a standardized MCP text response.
 *
 * Pass `{ isError: true }` for tool execution errors (upstream API failure,
 * business-logic validation failure, etc.). MCP spec recommends signalling
 * such errors via `CallToolResult.isError` so the LLM and clients can
 * distinguish them from successful responses without parsing the body.
 */
export function createTextResponse(text: string, options?: { isError?: boolean }): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text,
      },
    ],
    ...(options?.isError ? { isError: true } : {}),
  };
}

/**
 * Formats an error into a string message.
 * Handles both Error instances and other thrown values.
 *
 * @param error - The error to format
 * @returns Formatted error message string
 */
export function formatErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Formats error info from an HTTP response for error messages.
 * Parses JSON body and returns a human-readable string.
 *
 * @param response - The fetch Response object
 * @returns Formatted error info string
 */
export async function formatResponseErrorInfo(response: Response): Promise<string> {
  const result = await parseJsonResponse(response);
  return result.success ? JSON.stringify(result.data) : `(JSON parse failed: ${result.error})`;
}

/**
 * Builds the 403 error message. A non-JSON body means the request was rejected
 * before reaching the freee API (e.g. by an intermediate gateway), so the
 * permission / re-authentication guidance would be misleading.
 *
 * @param response - The fetch Response object
 * @param companyId - Company ID shown in the message
 * @param jsonGuidance - Guidance appended when the body is JSON
 */
export async function formatForbiddenMessage(
  response: Response,
  companyId: string | number | undefined,
  jsonGuidance: string,
): Promise<string> {
  const result = await parseJsonResponse(response);
  if (!result.success) {
    return (
      `アクセス拒否 (403): (JSON parse failed: ${result.error})\n` +
      `事業所ID: ${companyId}\n\n` +
      `リクエストが freee API に到達する前に拒否された可能性があります（API 以外の中継経路から JSON ではない応答が返されました）。\n` +
      `アプリの権限設定や再認証では解決しません。しばらく待ってから再試行してください。\n` +
      `それでも解決しない場合は、発生日時を添えて freee-mcp の GitHub Issues で報告してください。`
    );
  }
  return (
    `アクセス拒否 (403): ${JSON.stringify(result.data)}\n` +
    `事業所ID: ${companyId}\n\n` +
    jsonGuidance
  );
}

/**
 * Extracts structured error messages from freee API error responses.
 * Handles the common { errors: [{ messages: [...] }] } pattern.
 *
 * @param response - The fetch Response object
 * @param statusCode - The HTTP status code
 * @returns Formatted error message string
 */
export async function formatApiErrorMessage(
  response: Response,
  statusCode: number,
): Promise<string> {
  const result = await parseJsonResponse(response);

  let errorMessage = `API request failed: ${statusCode}`;

  if (result.success) {
    const errorData = result.data;
    if (errorData?.errors && Array.isArray(errorData.errors)) {
      const allMessages: string[] = [];
      for (const error of errorData.errors) {
        if (
          error &&
          typeof error === 'object' &&
          'messages' in error &&
          Array.isArray((error as { messages: string[] }).messages)
        ) {
          allMessages.push(...(error as { messages: string[] }).messages);
        }
      }
      if (allMessages.length > 0) {
        errorMessage += `\n\nエラー詳細:\n${allMessages.join('\n')}`;

        if (statusCode === 400) {
          errorMessage += `\n\nヒント: 不正なリクエストエラーが発生しました。`;
          errorMessage += `\n既存のデータを取得して正しい構造を確認することをお勧めします。`;
          errorMessage += `\n例: freee_api_get で既存データを取得し、正しい構造を確認してください。`;
        }
      }
    }

    if (!errorData?.errors) {
      errorMessage += `\n\n詳細: ${JSON.stringify(errorData)}`;
    }
  } else {
    errorMessage += `\n\n詳細: (JSON parse failed: ${result.error})`;
  }

  return errorMessage;
}
