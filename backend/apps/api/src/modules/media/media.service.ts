import { BadRequestException, Injectable, PayloadTooLargeException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ZOMATE_ERROR_CODES } from '@zomate/shared';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import * as path from 'path';

export type MediaPurpose = 'kyc' | 'avatars' | 'chat';

const ALLOWED_PURPOSES = new Set<MediaPurpose>(['kyc', 'avatars', 'chat']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Injectable()
export class MediaService {
  private readonly uploadRoot: string;

  constructor(private readonly configService: ConfigService) {
    this.uploadRoot = path.resolve(process.cwd(), 'uploads');
  }

  getUploadRoot(): string {
    return this.uploadRoot;
  }

  /**
   * Stores a validated image buffer on disk with strict MIME + magic-byte checks,
   * server-generated UUID filename, and path-traversal protection.
   */
  async saveUploadedImage(params: {
    buffer: Buffer;
    mimeType: string;
    purpose?: string;
    truncated?: boolean;
  }) {
    if (params.truncated || params.buffer.length > MAX_UPLOAD_BYTES) {
      throw new PayloadTooLargeException({
        code: ZOMATE_ERROR_CODES.MEDIA_FILE_TOO_LARGE,
        message: 'Dung lượng ảnh vượt quá giới hạn tối đa 5 MB.',
        detail: `Uploaded size ${params.buffer.length} exceeds ${MAX_UPLOAD_BYTES} bytes.`,
      });
    }

    if (params.buffer.length === 0) {
      throw new BadRequestException({
        code: ZOMATE_ERROR_CODES.MEDIA_UPLOAD_REQUIRED,
        message: 'File ảnh tải lên đang rỗng.',
        detail: 'Empty buffer received for media upload.',
      });
    }

    const normalizedMime = params.mimeType.toLowerCase().trim();
    const ext = MIME_TO_EXT[normalizedMime];
    if (!ext || !this.matchesImageMagicBytes(params.buffer, ext)) {
      throw new BadRequestException({
        code: ZOMATE_ERROR_CODES.MEDIA_INVALID_TYPE,
        message: 'Chỉ hỗ trợ tải lên file ảnh JPG, PNG hoặc WebP hợp lệ.',
        detail: `Invalid MIME (${params.mimeType}) or magic-bytes mismatch.`,
      });
    }

    const safePurpose: MediaPurpose = ALLOWED_PURPOSES.has(params.purpose as MediaPurpose)
      ? (params.purpose as MediaPurpose)
      : 'kyc';

    const targetDir = path.resolve(this.uploadRoot, safePurpose);
    if (!targetDir.startsWith(this.uploadRoot)) {
      throw new BadRequestException({
        code: ZOMATE_ERROR_CODES.VALIDATION_FAILED,
        message: 'Thư mục lưu trữ không hợp lệ.',
      });
    }

    await mkdir(targetDir, { recursive: true });

    const filename = `${randomUUID()}.${ext}`;
    const targetPath = path.resolve(targetDir, filename);
    if (!targetPath.startsWith(targetDir + path.sep)) {
      throw new BadRequestException({
        code: ZOMATE_ERROR_CODES.VALIDATION_FAILED,
        message: 'Đường dẫn tệp không hợp lệ.',
      });
    }

    await writeFile(targetPath, params.buffer);

    const publicBase = (
      this.configService.get<string>('S3_PUBLIC_URL') ||
      `${this.configService.get<string>('API_PUBLIC_URL') ?? 'http://localhost:4000'}/uploads`
    ).replace(/\/+$/, '');

    const relativePath = `${safePurpose}/${filename}`;
    return {
      url: `${publicBase}/${relativePath}`,
      path: `/uploads/${relativePath}`,
      purpose: safePurpose,
      mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
      sizeBytes: params.buffer.length,
    };
  }

  private matchesImageMagicBytes(buf: Buffer, ext: string): boolean {
    if (buf.length < 12) return false;
    if (ext === 'jpg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === 'png') {
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    }
    if (ext === 'webp') {
      return (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }
}

