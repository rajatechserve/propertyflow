import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

export interface ErrorBody {
  success: false;
  message: string;
  errors: unknown[];
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.toResponse(exception);
    response.status(status).json(body);
  }

  toResponse(exception: unknown): { status: number; body: ErrorBody } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        return { status, body: { success: false, message: res, errors: [] } };
      }
      const obj = res as { message?: string | string[]; errors?: unknown[]; error?: string };
      if (Array.isArray(obj.message)) {
        return {
          status,
          body: { success: false, message: obj.error ?? 'Request failed', errors: obj.message },
        };
      }
      return {
        status,
        body: {
          success: false,
          message: obj.message ?? exception.message,
          errors: obj.errors ?? [],
        },
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return this.build(HttpStatus.CONFLICT, 'A record with the same unique value already exists');
        case 'P2003':
          return this.build(HttpStatus.CONFLICT, 'The operation conflicts with a related record');
        case 'P2025':
          return this.build(HttpStatus.NOT_FOUND, 'Record not found');
        case 'P2034':
          return this.build(HttpStatus.CONFLICT, 'Concurrent update detected, please retry');
        default:
          break;
      }
    }

    const maybe = exception as { status?: unknown; message?: unknown } | null;
    if (maybe && typeof maybe.status === 'number' && maybe.status >= 400 && maybe.status < 500) {
      return this.build(maybe.status, typeof maybe.message === 'string' ? maybe.message : 'Bad request');
    }

    this.logger.error(
      exception instanceof Error ? (exception.stack ?? exception.message) : String(exception),
    );
    return this.build(HttpStatus.INTERNAL_SERVER_ERROR, 'Internal server error');
  }

  private build(status: number, message: string): { status: number; body: ErrorBody } {
    return { status, body: { success: false, message, errors: [] } };
  }
}