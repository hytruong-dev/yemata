import { Body, Controller, Delete, Get, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UpdateProfileDto, UpdateProfileSchema } from '@yemata/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipAgeCheck } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ApiErrorResponseDto,
  DeleteAccountResponseDto,
  MyProfileResponseDto,
  ProfileDataDto,
  UpdateProfileSwaggerDto,
} from '../../common/swagger';
import { ProfileService } from './profile.service';

@ApiTags('Profile (Hồ sơ Thần Cồn)')
@ApiBearerAuth()
@ApiCookieAuth('access_token')
@ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Thiếu hoặc sai JWT Access Token' })
@ApiForbiddenResponse({ type: ApiErrorResponseDto, description: 'Chưa xác minh đủ 18 tuổi hoặc tài khoản bị khóa' })
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('me')
  @ApiOperation({ summary: 'Đọc Hồ sơ Thần Cồn & Huy hiệu cộng đồng (FR-02)' })
  @ApiOkResponse({ type: MyProfileResponseDto, description: 'Thông tin hồ sơ cá nhân đầy đủ' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto, description: 'Không tìm thấy hồ sơ' })
  getMe(@CurrentUser() user: AuthUserPayload) {
    return this.profileService.getMyProfile(user.sub);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Cập nhật Hồ sơ Thần Cồn (FR-02)' })
  @ApiBody({ type: UpdateProfileSwaggerDto })
  @ApiOkResponse({ type: ProfileDataDto, description: 'Hồ sơ sau khi cập nhật' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Dữ liệu cập nhật không hợp lệ' })
  updateMe(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) dto: UpdateProfileDto,
  ) {
    return this.profileService.updateMyProfile(user.sub, dto);
  }

  @SkipAgeCheck()
  @Delete('me')
  @ApiOperation({
    summary: 'Xóa tài khoản & toàn bộ dữ liệu vĩnh viễn (Nghị định 13/2023/NĐ-CP)',
  })
  @ApiOkResponse({ type: DeleteAccountResponseDto, description: 'Đã xóa vĩnh viễn tài khoản và dữ liệu cá nhân' })
  deleteAccount(@CurrentUser() user: AuthUserPayload) {
    return this.profileService.deleteAccountPermanently(user.sub);
  }
}
