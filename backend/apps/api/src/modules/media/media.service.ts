import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { YEMATA_ERROR_CODES } from '@yemata/shared';
import { randomUUID } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import * as path from 'path';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';

export type MediaPurpose = 'kyc' | 'avatars' | 'chat';
export type StorageProvider = 'local' | 'supabase';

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
  private readonly logger = new Logger(MediaService.name);
  private readonly uploadRoot: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
  ) {
    this.uploadRoot = path.resolve(process.cwd(), 'uploads');
  }

  getUploadRoot(): string {
    return this.uploadRoot;
  }

  /**
   * Reads back an image that WE stored (local disk or Supabase Storage) from its public URL.
   * SSRF-safe: the URL is never fetched as-is. Only the trailing `<purpose>/<uuid>.<ext>`
   * object key is extracted and then read from our own storage backend.
   */
  async readStoredImage(
    publicUrl: string,
    expectedPurpose: MediaPurpose,
  ): Promise<{ buffer: Buffer; ext: string }> {
    let pathname = '';
    try {
      pathname = new URL(publicUrl).pathname;
    } catch {
      pathname = '';
    }
    const match = /(kyc|avatars|chat)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png|webp)$/i.exec(
      pathname,
    );
    if (!match || match[1].toLowerCase() !== expectedPurpose) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.MEDIA_INVALID_TYPE,
        message: 'Ảnh xác thực phải được tải lên qua hệ thống YÊMATA (Camera trực tiếp).',
        detail: `URL is not a ${expectedPurpose} object stored by YEMATA.`,
      });
    }
    const relativePath = `${match[1].toLowerCase()}/${match[2].toLowerCase()}.${match[3].toLowerCase()}`;
    const ext = match[3].toLowerCase();

    const localPath = path.resolve(this.uploadRoot, relativePath);
    if (localPath.startsWith(this.uploadRoot + path.sep)) {
      const local = await readFile(localPath).catch(() => null);
      if (local) return { buffer: local, ext };
    }

    const rawUrl = (this.configService.get<string>('SUPABASE_URL') ?? '').trim().replace(/\/+$/, '');
    const serviceRoleKey = (this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
    if (rawUrl.startsWith('https://') && serviceRoleKey) {
      const bucket = (
        this.configService.get<string>('SUPABASE_STORAGE_BUCKET') ||
        this.configService.get<string>('S3_BUCKET') ||
        'zomate-media'
      )
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, '');
      const res = await fetch(
        `${rawUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${relativePath}`,
        {
          headers: { Authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey },
          signal: AbortSignal.timeout(15_000),
        },
      ).catch(() => null);
      if (res?.ok) {
        const buffer = Buffer.from(await res.arrayBuffer());
        if (buffer.length > 0 && buffer.length <= MAX_UPLOAD_BYTES) return { buffer, ext };
      }
    }

    throw new NotFoundException({
      code: YEMATA_ERROR_CODES.MEDIA_UPLOAD_REQUIRED,
      message: 'Không tìm thấy ảnh quét khuôn mặt đã tải lên. Vui lòng quét lại.',
      detail: `Stored object ${relativePath} not found.`,
    });
  }

  /**
   * Verifies that a KYC QR Handoff token exists in Redis and is still pending (BE-1).
   * Allows cold-start mobile browsers to upload a KYC selfie without requiring a JWT login.
   */
  async assertPendingKycHandoff(handoffToken: string): Promise<void> {
    if (!handoffToken || !/^[A-Za-z0-9_-]{16,128}$/.test(handoffToken)) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Phiên QR xác thực KYC không hợp lệ hoặc đã hết hạn.',
        detail: 'Malformed or empty KYC handoff token.',
      });
    }

    const raw = await this.redis.client.get(REDIS_KEYS.kycHandoff(handoffToken));
    if (!raw) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Phiên QR xác thực KYC không tồn tại hoặc đã hết hạn 10 phút.',
        detail: `KYC handoff token ${handoffToken} not found or expired.`,
      });
    }

    const record = JSON.parse(raw) as { status?: string };
    if (record.status !== 'pending') {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.KYC_HANDOFF_EXPIRED,
        message: 'Phiên QR xác thực KYC này đã hoàn tất trước đó.',
        detail: `KYC handoff token ${handoffToken} is already ${record.status ?? 'used'}.`,
      });
    }
  }

  /**
   * Stores a validated image buffer using Supabase Storage (in production / supabase mode)
   * or local disk under ./uploads (in local dev), with strict MIME + magic-byte checks,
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
        code: YEMATA_ERROR_CODES.MEDIA_FILE_TOO_LARGE,
        message: 'Dung lượng ảnh vượt quá giới hạn tối đa 5 MB.',
        detail: `Uploaded size ${params.buffer.length} exceeds ${MAX_UPLOAD_BYTES} bytes.`,
      });
    }

    if (params.buffer.length === 0) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.MEDIA_UPLOAD_REQUIRED,
        message: 'File ảnh tải lên đang rỗng.',
        detail: 'Empty buffer received for media upload.',
      });
    }

    const normalizedMime = params.mimeType.toLowerCase().trim();
    const ext = MIME_TO_EXT[normalizedMime];
    if (!ext || !this.matchesImageMagicBytes(params.buffer, ext)) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.MEDIA_INVALID_TYPE,
        message: 'Chỉ hỗ trợ tải lên file ảnh JPG, PNG hoặc WebP hợp lệ.',
        detail: `Invalid MIME (${params.mimeType}) or magic-bytes mismatch.`,
      });
    }

    const safePurpose: MediaPurpose = ALLOWED_PURPOSES.has(params.purpose as MediaPurpose)
      ? (params.purpose as MediaPurpose)
      : 'kyc';
    const canonicalMime = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;
    const filename = `${randomUUID()}.${ext}`;
    const relativePath = `${safePurpose}/${filename}`;

    if (this.shouldUseSupabaseStorage()) {
      return this.uploadToSupabaseStorage({
        buffer: params.buffer,
        mimeType: canonicalMime,
        purpose: safePurpose,
        relativePath,
      });
    }

    return this.saveToLocalDisk({
      buffer: params.buffer,
      mimeType: canonicalMime,
      purpose: safePurpose,
      filename,
      relativePath,
    });
  }

  private shouldUseSupabaseStorage(): boolean {
    const driver = this.configService.get<string>('MEDIA_STORAGE_DRIVER') ?? 'auto';
    if (driver === 'local') return false;

    const supabaseUrl = (this.configService.get<string>('SUPABASE_URL') ?? '').trim();
    const serviceRoleKey = (
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    ).trim();
    const isProd = (this.configService.get<string>('NODE_ENV') ?? 'development') === 'production';

    if (driver === 'supabase') {
      return Boolean(supabaseUrl && serviceRoleKey);
    }

    // auto: use Supabase Storage in production when credentials are present, local disk in dev/test
    return isProd && Boolean(supabaseUrl && serviceRoleKey);
  }

  private async uploadToSupabaseStorage(params: {
    buffer: Buffer;
    mimeType: string;
    purpose: MediaPurpose;
    relativePath: string;
  }) {
    const rawUrl = (this.configService.get<string>('SUPABASE_URL') ?? '').trim().replace(/\/+$/, '');
    const serviceRoleKey = (
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    ).trim();
    const bucket = (
      this.configService.get<string>('SUPABASE_STORAGE_BUCKET') ||
      this.configService.get<string>('S3_BUCKET') ||
      'zomate-media'
    )
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '');

    // SSRF guard: strictly enforce https Supabase origin from server env
    if (!rawUrl.startsWith('https://')) {
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Cấu hình lưu trữ ảnh Supabase Storage không hợp lệ.',
        detail: 'SUPABASE_URL must be a valid https:// URL.',
      });
    }

    const objectUrl = `${rawUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${params.relativePath}`;
    const sendUpload = () =>
      fetch(objectUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
          'Content-Type': params.mimeType,
          'x-upsert': 'true',
        },
        body: new Uint8Array(params.buffer),
        signal: AbortSignal.timeout(15_000),
      });

    let res = await sendUpload();
    if (res.status === 400 || res.status === 404) {
      const errBody = await res.text().catch(() => '');
      if (errBody.toLowerCase().includes('bucket') || res.status === 404) {
        this.logger.log(`Creating public Supabase Storage bucket "${bucket}"...`);
        await fetch(`${rawUrl}/storage/v1/bucket`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            apikey: serviceRoleKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ id: bucket, name: bucket, public: true }),
          signal: AbortSignal.timeout(10_000),
        }).catch(() => undefined);
        res = await sendUpload();
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể lưu ảnh lên hệ thống lưu trữ đám mây.',
        detail: `Supabase Storage upload failed (${res.status}): ${errText.slice(0, 200)}`,
      });
    }

    const configuredPublic = (this.configService.get<string>('S3_PUBLIC_URL') ?? '')
      .trim()
      .replace(/\/+$/, '');
    const useCustomPublicBase =
      configuredPublic.startsWith('https://') && !configuredPublic.includes('localhost');
    const publicUrl = useCustomPublicBase
      ? `${configuredPublic}/${params.relativePath}`
      : `${rawUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${params.relativePath}`;

    return {
      url: publicUrl,
      path: `/storage/v1/object/public/${bucket}/${params.relativePath}`,
      purpose: params.purpose,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      storageProvider: 'supabase' as StorageProvider,
    };
  }

  private async saveToLocalDisk(params: {
    buffer: Buffer;
    mimeType: string;
    purpose: MediaPurpose;
    filename: string;
    relativePath: string;
  }) {
    const targetDir = path.resolve(this.uploadRoot, params.purpose);
    if (!targetDir.startsWith(this.uploadRoot)) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.VALIDATION_FAILED,
        message: 'Thư mục lưu trữ không hợp lệ.',
      });
    }

    await mkdir(targetDir, { recursive: true });

    const targetPath = path.resolve(targetDir, params.filename);
    if (!targetPath.startsWith(targetDir + path.sep)) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.VALIDATION_FAILED,
        message: 'Đường dẫn tệp không hợp lệ.',
      });
    }

    await writeFile(targetPath, params.buffer);

    const publicBase = (
      this.configService.get<string>('S3_PUBLIC_URL') ||
      `${this.configService.get<string>('API_PUBLIC_URL') ?? 'http://localhost:4000'}/uploads`
    ).replace(/\/+$/, '');

    return {
      url: `${publicBase}/${params.relativePath}`,
      path: `/uploads/${params.relativePath}`,
      purpose: params.purpose,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      storageProvider: 'local' as StorageProvider,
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
