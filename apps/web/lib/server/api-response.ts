import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DatabaseFoundationError } from "@bisika/database";

export function jsonOk<T>(
  data: T,
  status = 200,
  headers?: HeadersInit,
): NextResponse {
  return NextResponse.json(data, { status, headers });
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  headers?: HeadersInit,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
      },
    },
    { status, headers },
  );
}

/**
 * Maps known typed domain/security errors to safe French API responses.
 * Never leaks raw SQL messages, stack traces, or internal credentials.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof DatabaseFoundationError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  if (error instanceof ZodError) {
    return jsonError("validation_error", "Donnees invalides.", 400);
  }

  return jsonError("internal_error", "Une erreur interne est survenue.", 500);
}
