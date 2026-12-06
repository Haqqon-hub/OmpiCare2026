import { NextResponse } from "next/server";
import { ZodError } from "zod";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: Record<string, string[]>
) {
  const body: ApiErrorBody = {
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  };
  return NextResponse.json(body, { status });
}

export function apiValidationError(err: ZodError) {
  const fieldErrors = err.flatten().fieldErrors as Record<string, string[]>;
  const firstMessage =
    err.issues[0]?.message ?? "Input tidak valid. Periksa kembali isian formulir.";
  return apiError("VALIDATION_ERROR", firstMessage, 400, fieldErrors);
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}
