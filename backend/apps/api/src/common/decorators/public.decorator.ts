import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const SKIP_AGE_CHECK_KEY = 'skipAgeCheck';
export const SkipAgeCheck = () => SetMetadata(SKIP_AGE_CHECK_KEY, true);

