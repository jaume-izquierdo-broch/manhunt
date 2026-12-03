import { HttpStatus } from '@nestjs/common';
import type { ErrorCode } from '@manhunt/types';

/**
 * Expected business error with a stable `ErrorCode` for clients. Sent by
 * `HttpExceptionFilter` (HTTP) and `withAck` (WebSocket). Each module builds
 * its own in `*.errors.ts`.
 */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status: HttpStatus = HttpStatus.BAD_REQUEST,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
