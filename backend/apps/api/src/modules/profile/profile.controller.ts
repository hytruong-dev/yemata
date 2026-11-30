import { Body, Controller, Delete, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UpdateProfileDto, UpdateProfileSchema } from '@zomate/shared';
import { AuthUserPayload, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ProfileService } from './profile.service';

@ApiTags('Profile (Hồ sơ Thần Cồn)')
@ApiBearerAuth()
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('me')
  @ApiOperation({ summary: 'Đọc Hồ sơ Thần Cồn & Huy hiệu cộng đồng (FR-02)' })
  getMe(@CurrentUser() user: AuthUserPayload) {
    return this.profileService.getMyProfile(user.sub);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Cập nhật Hồ sơ Thần Cồn (FR-02)' })
  updateMe(
    @CurrentUser() user: AuthUserPayload,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) dto: UpdateProfileDto,
  ) {
    return this.profileService.updateMyProfile(user.sub, dto);
  }

  @Delete('me')
  @ApiOperation({
    summary: 'Xóa tài khoản & toàn bộ dữ liệu vĩnh viễn (Nghị định 13/2023/NĐ-CP)',
  })
  deleteAccount(@CurrentUser() user: AuthUserPayload) {
    return this.profileService.deleteAccountPermanently(user.sub);
  }
}

