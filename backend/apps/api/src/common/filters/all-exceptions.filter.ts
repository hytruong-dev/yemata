import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiErrorResponse, YEMATA_ERROR_CODES } from '@yemata/shared';
import { FastifyReply, FastifyRequest } from 'fastify';
import { AuthUserPayload } from '../decorators/current-user.decorator';

interface PgLikeError extends Error {
  code?: string;
  detail?: string;
  constraint?: string;
  table?: string;
  column?: string;
}

interface FastifyLikeError extends Error {
  code?: string;
  statusCode?: number;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') {
      return;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest & { user?: AuthUserPayload }>();
    const requestId = (request.id as string | undefined) ?? undefined;
    const userId = request.user?.sub;

    const resolved = this.resolveError(exception);
    const payload: ApiErrorResponse = {
      statusCode: resolved.statusCode,
      code: resolved.code,
      error: resolved.error,
      message: resolved.message,
      ...(resolved.detail ? { detail: resolved.detail } : {}),
      ...(resolved.errors ? { errors: resolved.errors } : {}),
      ...(resolved.faceMatch ? { faceMatch: resolved.faceMatch } : {}),
      ...(requestId ? { requestId } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    const logContext = {
      requestId,
      method: request.method,
      path: request.url,
      userId: userId ?? null,
      statusCode: resolved.statusCode,
      code: resolved.code,
      message: resolved.message,
      detail: resolved.detail ?? null,
      ...(resolved.errors ? { errors: resolved.errors } : {}),
      ...(resolved.internalMeta ? { meta: resolved.internalMeta } : {}),
    };

    if (resolved.statusCode >= 500) {
      this.logger.error(
        JSON.stringify(logContext),
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(JSON.stringify(logContext));
    }

    void response.status(resolved.statusCode).send(payload);
  }

  private resolveError(exception: unknown): {
    statusCode: number;
    code: string;
    error: string;
    message: string;
    detail?: string;
    errors?: Array<{ path: string; code?: string; message: string }>;
    /** Transparent face-match numbers for KYC_FACE_MISMATCH (never contains biometrics). */
    faceMatch?: Record<string, unknown>;
    internalMeta?: Record<string, unknown>;
  } {
    // 1. NestJS HttpException (business errors, guards, validation pipes, ThrottlerException)
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const httpErrorLabel = HttpStatus[statusCode] ?? 'HttpException';
      const rawRes = exception.getResponse();

      if (typeof rawRes === 'string') {
        return {
          statusCode,
          code: this.inferCodeFromHttpStatus(statusCode, rawRes),
          error: httpErrorLabel,
          message: rawRes,
        };
      }

      if (typeof rawRes === 'object' && rawRes !== null) {
        const obj = rawRes as Record<string, unknown>;
        const rawMessage = Array.isArray(obj.message)
          ? obj.message.join('; ')
          : typeof obj.message === 'string'
            ? obj.message
            : exception.message;

        const inferredCode =
          typeof obj.code === 'string'
            ? obj.code
            : this.inferCodeFromHttpStatus(statusCode, rawMessage);

        return {
          statusCode,
          code: inferredCode,
          error: typeof obj.error === 'string' ? obj.error : httpErrorLabel,
          message: rawMessage,
          detail: typeof obj.detail === 'string' ? obj.detail : undefined,
          errors: Array.isArray(obj.errors)
            ? (obj.errors as Array<{ path: string; code?: string; message: string }>)
            : undefined,
          faceMatch:
            typeof obj.faceMatch === 'object' && obj.faceMatch !== null
              ? (obj.faceMatch as Record<string, unknown>)
              : undefined,
        };
      }
    }

    // 2. PostgreSQL SQLSTATE errors
    const pgErr = exception as PgLikeError;
    if (pgErr && typeof pgErr.code === 'string') {
      const mappedPg = this.mapPostgresError(pgErr);
      if (mappedPg) return mappedPg;
    }

    // 3. Fastify content-type / body parser errors (e.g. FST_ERR_CTP_EMPTY_JSON_BODY)
    const fastifyErr = exception as FastifyLikeError;
    if (fastifyErr && typeof fastifyErr.code === 'string' && fastifyErr.code.startsWith('FST_')) {
      const statusCode = fastifyErr.statusCode ?? HttpStatus.BAD_REQUEST;
      return {
        statusCode,
        code: fastifyErr.code,
        error: HttpStatus[statusCode] ?? 'FastifyError',
        message: fastifyErr.message,
        detail: `Fastify parser error (${fastifyErr.code})`,
      };
    }

    // 4. Generic JS Error / Connection Errors (never return vague generic message)
    if (exception instanceof Error) {
      const errCode = (exception as { code?: string }).code;
      const isConnError =
        errCode === 'ECONNREFUSED' ||
        errCode === 'ETIMEDOUT' ||
        errCode === 'ENOTFOUND' ||
        errCode === 'ECONNRESET';

      if (isConnError) {
        return {
          statusCode: HttpStatus.SERVICE_UNAVAILABLE,
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          error: 'Service Unavailable',
          message: `Không thể kết nối dịch vụ hạ tầng (${errCode}): ${exception.message}`,
          detail: `Infrastructure network failure (${errCode})`,
          internalMeta: { errCode, name: exception.name },
        };
      }

      const isProd = process.env.NODE_ENV === 'production';
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: YEMATA_ERROR_CODES.INTERNAL_SERVER_ERROR,
        error: 'Internal Server Error',
        message: isProd
          ? `Lỗi xử lý máy chủ (${exception.name}). Vui lòng gửi mã requestId cho bộ phận kỹ thuật.`
          : `Lỗi máy chủ [${exception.name}]: ${exception.message}`,
        detail: isProd ? exception.name : exception.message,
        internalMeta: { name: exception.name, message: exception.message },
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: YEMATA_ERROR_CODES.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: `Lỗi không xác định: ${String(exception)}`,
    };
  }

  private mapPostgresError(pgErr: PgLikeError) {
    switch (pgErr.code) {
      case '23505':
        return {
          statusCode: HttpStatus.CONFLICT,
          code: YEMATA_ERROR_CODES.DB_UNIQUE_VIOLATION,
          error: 'Conflict',
          message: `Dữ liệu bị trùng lặp (vi phạm ràng buộc ${pgErr.constraint ?? 'unique'}).`,
          detail: pgErr.detail ?? pgErr.message,
          internalMeta: { pgCode: pgErr.code, constraint: pgErr.constraint, table: pgErr.table },
        };
      case '23503':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          code: YEMATA_ERROR_CODES.DB_FOREIGN_KEY_VIOLATION,
          error: 'Bad Request',
          message: `Tham chiếu dữ liệu không tồn tại (${pgErr.constraint ?? 'foreign_key'}).`,
          detail: pgErr.detail ?? pgErr.message,
          internalMeta: { pgCode: pgErr.code, constraint: pgErr.constraint, table: pgErr.table },
        };
      case '23514':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          code: YEMATA_ERROR_CODES.DB_CHECK_VIOLATION,
          error: 'Bad Request',
          message: `Giá trị vi phạm điều kiện kiểm tra (${pgErr.constraint ?? 'check'}).`,
          detail: pgErr.detail ?? pgErr.message,
          internalMeta: { pgCode: pgErr.code, constraint: pgErr.constraint, table: pgErr.table },
        };
      case '23502':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          code: YEMATA_ERROR_CODES.DB_NOT_NULL_VIOLATION,
          error: 'Bad Request',
          message: `Thiếu giá trị bắt buộc cho cột "${pgErr.column ?? 'unknown'}".`,
          detail: pgErr.detail ?? pgErr.message,
          internalMeta: { pgCode: pgErr.code, column: pgErr.column, table: pgErr.table },
        };
      case '22P02':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          code: YEMATA_ERROR_CODES.DB_INVALID_INPUT_SYNTAX,
          error: 'Bad Request',
          message: 'Định dạng dữ liệu hoặc UUID truyền lên không hợp lệ.',
          detail: pgErr.message,
          internalMeta: { pgCode: pgErr.code },
        };
      case '57P01':
      case '08006':
      case '08001':
        return {
          statusCode: HttpStatus.SERVICE_UNAVAILABLE,
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          error: 'Service Unavailable',
          message: `Kết nối cơ sở dữ liệu tạm thời gián đoạn (${pgErr.code}).`,
          detail: pgErr.message,
          internalMeta: { pgCode: pgErr.code },
        };
      default:
        return null;
    }
  }

  private inferCodeFromHttpStatus(statusCode: number, message: string): string {
    if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
      return YEMATA_ERROR_CODES.THROTTLE_RATE_LIMITED;
    }
    if (
      statusCode === HttpStatus.BAD_REQUEST &&
      message.toLowerCase().includes('uuid')
    ) {
      return YEMATA_ERROR_CODES.INVALID_UUID_PARAM;
    }
    if (statusCode === HttpStatus.NOT_FOUND) {
      return 'RESOURCE_NOT_FOUND';
    }
    return `HTTP_${statusCode}`;
  }
}
