import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { AppException } from '@/common/errors/app.exception';

function isPrismaKnownError(
  err: unknown
): err is { code: string; meta?: Record<string, unknown> } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string' &&
    (err as { code: string }).code.startsWith('P')
  );
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof AppException) {
      return response.status(exception.getStatus()).json({
        error: {
          code: exception.code,
          message: exception.message,
          ...(exception.details !== undefined ? { details: exception.details } : {}),
        },
      });
    }

    if (exception instanceof ZodError) {
      return response.status(HttpStatus.BAD_REQUEST).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request payload',
          details: exception.flatten().fieldErrors,
        },
      });
    }

    if (isPrismaKnownError(exception)) {
      if (exception.code === 'P2002') {
        return response.status(HttpStatus.CONFLICT).json({
          error: {
            code: 'CONFLICT',
            message: 'Resource already exists',
          },
        });
      }

      if (exception.code === 'P2025') {
        return response.status(HttpStatus.NOT_FOUND).json({
          error: {
            code: 'NOT_FOUND',
            message: 'Resource not found',
          },
        });
      }

      if (exception.code === 'P2003') {
        return response.status(HttpStatus.CONFLICT).json({
          error: {
            code: 'CONSTRAINT_VIOLATION',
            message: 'Operation violates a database relation constraint',
          },
        });
      }
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const message =
        typeof raw === 'string'
          ? raw
          : typeof raw === 'object' && raw !== null && 'message' in raw
            ? String((raw as { message: unknown }).message)
            : exception.message;

      const code =
        status === HttpStatus.UNAUTHORIZED
          ? 'UNAUTHORIZED'
          : status === HttpStatus.FORBIDDEN
            ? 'FORBIDDEN'
            : status === HttpStatus.NOT_FOUND
              ? 'NOT_FOUND'
              : 'HTTP_ERROR';

      return response.status(status).json({
        error: {
          code,
          message,
        },
      });
    }

    console.error('[NEST_API_ERROR]', exception);
    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  }
}
