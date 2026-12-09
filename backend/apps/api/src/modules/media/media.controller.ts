import { BadRequestException, Controller, Param, Post, Query, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiPayloadTooLargeResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import '@fastify/multipart';
import { YEMATA_ERROR_CODES } from '@yemata/shared';
import { FastifyRequest } from 'fastify';
import { Public, SkipAgeCheck } from '../../common/decorators/public.decorator';
import {
  ApiErrorResponseDto,
  MediaUploadResponseDto,
  MediaUploadSwaggerDto,
} from '../../common/swagger';
import { MediaService } from './media.service';

@ApiTags('Media & KYC Upload')
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @ApiBearerAuth()
  @ApiCookieAuth('access_token')
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
  @SkipAgeCheck()
  @Post('upload')
  @ApiOperation({
    summary: 'Tải ảnh Selfie KYC / Avatar / Ảnh chat (yêu cầu JWT — FR-01 & FR-08)',
    description:
      'Nhận `multipart/form-data` trường `file` (JPG, PNG, WebP, tối đa 5 MB). Dùng `url` trả về để truyền vào `kycSelfieUrl` của `POST /api/auth/verify-age-kyc` hoặc gửi ảnh trong Chat.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiQuery({
    name: 'purpose',
    required: false,
    enum: ['kyc', 'avatars', 'chat'],
    example: 'kyc',
    description: 'Mục đích lưu trữ ảnh (mặc định: `kyc`)',
  })
  @ApiBody({ type: MediaUploadSwaggerDto })
  @ApiCreatedResponse({ type: MediaUploadResponseDto, description: 'Tải ảnh lên thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Thiếu file hoặc sai định dạng ảnh' })
  @ApiPayloadTooLargeResponse({ type: ApiErrorResponseDto, description: 'File vượt quá 5 MB' })
  async uploadImage(
    @Req() req: FastifyRequest,
    @Query('purpose') purpose?: string,
  ) {
    return this.handleMultipartUpload(req, purpose);
  }

  @Public()
  @Post('kyc-handoff/:token/upload')
  @ApiOperation({
    summary: 'Tải ảnh Selfie KYC không cần JWT bằng `handoffToken` trên Mobile (BE-1)',
    description:
      'Dùng khi người dùng quét mã QR từ Desktop mở trang `/kyc/handoff/[token]` trên điện thoại chưa đăng nhập. Token chỉ hợp lệ 10 phút khi phiên còn trạng thái `pending`. Sau khi nhận `url`, gửi tiếp vào `POST /api/auth/kyc-handoff/:token/complete`.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'token', description: 'handoffToken từ QR code Desktop' })
  @ApiBody({ type: MediaUploadSwaggerDto })
  @ApiCreatedResponse({ type: MediaUploadResponseDto, description: 'Tải ảnh Selfie KYC thành công' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Thiếu file, sai định dạng hoặc phiên QR đã hoàn tất' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'handoffToken không tồn tại hoặc đã hết hạn 10 phút' })
  @ApiPayloadTooLargeResponse({ type: ApiErrorResponseDto, description: 'File vượt quá 5 MB' })
  async uploadKycHandoffImage(
    @Param('token') handoffToken: string,
    @Req() req: FastifyRequest,
  ) {
    await this.mediaService.assertPendingKycHandoff(handoffToken);
    return this.handleMultipartUpload(req, 'kyc');
  }

  private async handleMultipartUpload(req: FastifyRequest, purpose?: string) {
    if (typeof req.file !== 'function') {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.MEDIA_UPLOAD_REQUIRED,
        message: 'Yêu cầu gửi dữ liệu dạng multipart/form-data.',
        detail: 'Fastify multipart plugin is not attached to request.',
      });
    }

    const part = await req.file();
    if (!part) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.MEDIA_UPLOAD_REQUIRED,
        message: 'Vui lòng chọn file ảnh để tải lên.',
        detail: 'Missing multipart file field.',
      });
    }

    const buffer = await part.toBuffer();
    return this.mediaService.saveUploadedImage({
      buffer,
      mimeType: part.mimetype,
      purpose,
      truncated: Boolean(part.file?.truncated),
    });
  }
}
