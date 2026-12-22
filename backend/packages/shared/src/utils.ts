import { YEMATA_CONSTANTS } from './constants';

/**
 * Checks whether a given YYYY-MM-DD birth date satisfies Vietnam Law 44/2019/QH14 (>= 18 years old).
 */
export function calculateAge(birthDate: Date | string, now: Date = new Date()): number {
  const dob = typeof birthDate === 'string' ? new Date(`${birthDate}T00:00:00Z`) : birthDate;
  if (Number.isNaN(dob.getTime())) {
    return -1;
  }
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function isAdult(birthDate: Date | string, now: Date = new Date()): boolean {
  return calculateAge(birthDate, now) >= YEMATA_CONSTANTS.MIN_AGE;
}

/**
 * Rounds an amount UP to the nearest 1,000 VND for convenient VietQR bank transfers (FR-08 BR-08.2).
 */
export function roundUpToNearestThousand(amountVnd: number): number {
  if (amountVnd <= 0) return 0;
  return Math.ceil(amountVnd / 1000) * 1000;
}

export interface BillSplitCalculation {
  totalAmountVnd: number;
  participantCount: number;
  perPersonVnd: number;
  vietQrUrl: string;
}

/**
 * Builds a dynamic VietQR image URL using img.vietqr.io (free, direct peer-to-peer transfer).
 */
export function buildVietQrUrl(params: {
  bankId: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  description?: string;
}): string {
  const bank = encodeURIComponent(params.bankId.trim().toUpperCase());
  const acc = encodeURIComponent(params.accountNumber.trim());
  const query = new URLSearchParams({
    amount: String(Math.max(0, Math.round(params.amountVnd))),
    addInfo: (params.description ?? 'Chia bill Yemata').slice(0, 50),
    accountName: params.accountName.trim().toUpperCase(),
  });
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?${query.toString()}`;
}

export function calculateEqualBillSplit(params: {
  totalAmountVnd: number;
  participantCount: number;
  bankId: string;
  accountNumber: string;
  accountName: string;
  description?: string;
}): BillSplitCalculation {
  const perPersonVnd = roundUpToNearestThousand(
    params.totalAmountVnd / Math.max(1, params.participantCount),
  );
  const vietQrUrl = buildVietQrUrl({
    bankId: params.bankId,
    accountNumber: params.accountNumber,
    accountName: params.accountName,
    amountVnd: perPersonVnd,
    description: params.description,
  });

  return {
    totalAmountVnd: params.totalAmountVnd,
    participantCount: params.participantCount,
    perPersonVnd,
    vietQrUrl,
  };
}

/**
 * Content moderation check for status quotes and notes (FR-03 BR-03.1):
 * Blocks phone numbers, external URLs, and solicitation/booking-bar spam keywords.
 */
const PHONE_REGEX = /(?:\+84|0)(?:[\s.-]?\d){8,10}/;
const URL_REGEX = /(?:https?:\/\/|www\.|t\.me\/|zalo\.me\/|fb\.com\/|bit\.ly\/)/i;
const FORBIDDEN_PATTERNS = [
  /booking\s*bar/i,
  /chim\s*mồi/i,
  /gái\s*gọi/i,
  /đi\s*khách/i,
  /sugar\s*(?:baby|daddy)/i,
  /ép\s*uống/i,
  /thi\s*uống/i,
  /cá\s*độ/i,
  /tài\s*xỉu/i,
];

export function checkContentModeration(text: string): {
  safe: boolean;
  reason?: string;
} {
  if (!text) return { safe: true };
  if (PHONE_REGEX.test(text)) {
    return { safe: false, reason: 'Không được chứa số điện thoại trong lời rủ.' };
  }
  if (URL_REGEX.test(text)) {
    return { safe: false, reason: 'Không được chứa đường dẫn bên ngoài trong lời rủ.' };
  }
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(text)) {
      return {
        safe: false,
        reason: 'Nội dung vi phạm tiêu chuẩn cộng đồng văn minh của YÊMATA.',
      };
    }
  }
  return { safe: true };
}

/**
 * Generates safe ride-hailing deep links (FR-09 BR-09.1).
 */
export function buildRideHailingDeepLinks(params?: {
  destLat?: number;
  destLng?: number;
  destName?: string;
}): {
  grab: string;
  xanhSm: string;
  xanhsm: string;
  be: string;
  warningMessage: string;
  legalWarning: string;
} {
  const destName = params?.destName?.trim();
  const query =
    params?.destLat !== undefined && params?.destLng !== undefined
      ? `?dropoff_lat=${params.destLat}&dropoff_lng=${params.destLng}&dropoff_name=${encodeURIComponent(destName || 'Home')}`
      : destName
        ? `?dropoff_name=${encodeURIComponent(destName)}`
        : '';

  const xanhUrl = `xanhsm://booking${query}`;
  return {
    grab: `grab://open?screenType=BOOKING${query ? `&${query.slice(1)}` : ''}`,
    xanhSm: xanhUrl,
    xanhsm: xanhUrl,
    be: `beapp://booking${query}`,
    warningMessage: YEMATA_CONSTANTS.LEGAL_WARNINGS.DONT_DRINK_AND_DRIVE,
    legalWarning: YEMATA_CONSTANTS.LEGAL_WARNINGS.DONT_DRINK_AND_DRIVE,
  };
}

