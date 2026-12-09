import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { YEMATA_ERROR_CODES } from '@yemata/shared';
import { ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe<T = unknown> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown, metadata: ArgumentMetadata): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        path: issue.path.join('.') || metadata.data || 'body',
        code: issue.code,
        message: issue.message,
      }));
      const summary = errors.map((e) => `${e.path}: ${e.message}`).join('; ');

      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.VALIDATION_FAILED,
        message: `Dữ liệu đầu vào không hợp lệ (${summary})`,
        detail: `Validation failed at ${metadata.type} (${errors.length} issue(s))`,
        errors,
      });
    }
    return result.data;
  }
}
