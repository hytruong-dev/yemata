import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { YEMATA_ERROR_CODES } from '@yemata/shared';

export type SmsOtpProvider = 'android_gateway' | 'esms' | 'speedsms' | 'console';

const ANDROID_SMS_GATEWAY_ENDPOINT = 'https://api.sms-gate.app/3rdparty/v1/messages';

export interface SmsOtpDeliveryResult {
  provider: SmsOtpProvider;
  delivered: boolean;
  providerMessageId?: string;
}

interface EsmsSendResponse {
  CodeResult?: string | number;
  SMSID?: string;
  ErrorMessage?: string | null;
}

interface SpeedSmsSendResponse {
  status?: string;
  code?: string | number;
  message?: string;
  data?: {
    tranId?: string | number;
    totalSMS?: number;
    invalidPhone?: string[];
  };
}

/**
 * Dispatches 6-digit login OTPs via Vietnamese SMS gateways (eSMS.vn / SpeedSMS.vn)
 * with explicit fail-closed behavior when real SMS delivery is required.
 */
@Injectable()
export class SmsOtpService {
  private readonly logger = new Logger(SmsOtpService.name);

  constructor(private readonly configService: ConfigService) {}

  resolveProvider(): SmsOtpProvider {
    const driver = (this.configService.get<string>('SMS_DRIVER') ?? 'auto').trim().toLowerCase();
    const hasAndroidGateway = this.hasAndroidGatewayCredentials();
    const hasEsms = this.hasEsmsCredentials();
    const hasSpeedSms = Boolean(this.configService.get<string>('SPEEDSMS_ACCESS_TOKEN')?.trim());
    const requireReal =
      this.isTruthy(this.configService.get<string>('SMS_REQUIRE_REAL')) ||
      this.configService.get<string>('NODE_ENV') === 'production';

    let selected: SmsOtpProvider;
    if (driver === 'android_gateway') {
      if (!hasAndroidGateway) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message:
            'Android SMS Gateway chưa được cấu hình (thiếu ANDROID_SMS_GATEWAY_USERNAME / ANDROID_SMS_GATEWAY_PASSWORD).',
          detail: 'SMS_DRIVER=android_gateway selected without Android SMS Gateway credentials.',
        });
      }
      selected = 'android_gateway';
    } else if (driver === 'esms') {
      if (!hasEsms) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message: 'Cổng SMS eSMS.vn chưa được cấu hình đầy đủ (thiếu ESMS_API_KEY / ESMS_SECRET_KEY).',
          detail: 'SMS_DRIVER=esms selected without ESMS_API_KEY and ESMS_SECRET_KEY.',
        });
      }
      selected = 'esms';
    } else if (driver === 'speedsms') {
      if (!hasSpeedSms) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message: 'Cổng SMS SpeedSMS.vn chưa được cấu hình đầy đủ (thiếu SPEEDSMS_ACCESS_TOKEN).',
          detail: 'SMS_DRIVER=speedsms selected without SPEEDSMS_ACCESS_TOKEN.',
        });
      }
      selected = 'speedsms';
    } else if (driver === 'console') {
      selected = 'console';
    } else if (hasAndroidGateway) {
      selected = 'android_gateway';
    } else if (hasEsms) {
      selected = 'esms';
    } else if (hasSpeedSms) {
      selected = 'speedsms';
    } else {
      selected = 'console';
    }

    if (selected === 'console' && requireReal) {
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message:
          'Dịch vụ gửi SMS OTP thật chưa được cấu hình. Vui lòng thêm API key eSMS.vn hoặc SpeedSMS.vn.',
        detail: 'Real SMS OTP required (NODE_ENV=production or SMS_REQUIRE_REAL=true) but no gateway credentials exist.',
      });
    }

    return selected;
  }

  async sendOtp(normalizedPhoneE164: string, code: string): Promise<SmsOtpDeliveryResult> {
    const provider = this.resolveProvider();
    const content = this.buildOtpMessage(code);

    if (provider === 'android_gateway') {
      return this.sendViaAndroidGateway(normalizedPhoneE164, content);
    }
    if (provider === 'esms') {
      return this.sendViaEsms(normalizedPhoneE164, content);
    }
    if (provider === 'speedsms') {
      return this.sendViaSpeedSms(normalizedPhoneE164, content);
    }

    this.logger.debug(`SMS_DRIVER=console fallback for ${this.maskPhone(normalizedPhoneE164)}`);
    return { provider: 'console', delivered: false };
  }

  buildOtpMessage(code: string): string {
    return `YEMATA: Ma xac thuc OTP cua ban la ${code}. Hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.`;
  }

  toDomesticVnPhone(e164: string): string {
    return e164.startsWith('+84') ? `0${e164.slice(3)}` : e164;
  }

  toSpeedSmsPhone(e164: string): string {
    return e164.startsWith('+') ? e164.slice(1) : e164.startsWith('0') ? `84${e164.slice(1)}` : e164;
  }

  private hasAndroidGatewayCredentials(): boolean {
    const user = this.configService.get<string>('ANDROID_SMS_GATEWAY_USERNAME')?.trim();
    const pass = this.configService.get<string>('ANDROID_SMS_GATEWAY_PASSWORD')?.trim();
    return Boolean(user && pass);
  }

  private hasEsmsCredentials(): boolean {
    const apiKey = this.configService.get<string>('ESMS_API_KEY')?.trim();
    const secretKey = this.configService.get<string>('ESMS_SECRET_KEY')?.trim();
    return Boolean(apiKey && secretKey);
  }

  private isTruthy(val?: string): boolean {
    return ['1', 'true', 'yes', 'on'].includes((val ?? '').trim().toLowerCase());
  }

  private maskPhone(phone: string): string {
    if (phone.length <= 4) return '****';
    return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
  }

  private async sendViaAndroidGateway(
    normalizedPhoneE164: string,
    content: string,
  ): Promise<SmsOtpDeliveryResult> {
    const username = this.configService.get<string>('ANDROID_SMS_GATEWAY_USERNAME')?.trim() ?? '';
    const password = this.configService.get<string>('ANDROID_SMS_GATEWAY_PASSWORD')?.trim() ?? '';
    const authHeader = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;

    let response: Response;
    try {
      response = await fetch(ANDROID_SMS_GATEWAY_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify({
          textMessage: { text: content },
          phoneNumbers: [normalizedPhoneE164],
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      this.logger.error(
        `Android SMS Gateway request failed for ${this.maskPhone(normalizedPhoneE164)}: ${reason}`,
      );
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể kết nối Android SMS Gateway. Kiểm tra mạng/máy Android đang chạy app.',
        detail: `Android SMS Gateway network error: ${reason}`,
      });
    }

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      state?: string;
      message?: string;
    };
    if (!response.ok) {
      const errMsg = data.message || `HTTP ${response.status}`;
      this.logger.warn(
        `Android SMS Gateway rejected OTP to ${this.maskPhone(normalizedPhoneE164)}: ${errMsg}`,
      );
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Gửi OTP qua Android SMS Gateway thất bại. Kiểm tra tài khoản Cloud hoặc máy Android.',
        detail: `Android SMS Gateway HTTP ${response.status}: ${errMsg}`,
      });
    }

    this.logger.log(
      `Queued OTP via Android SMS Gateway to ${this.maskPhone(normalizedPhoneE164)} (id=${data.id ?? 'n/a'}, state=${data.state ?? 'n/a'})`,
    );
    return {
      provider: 'android_gateway',
      delivered: true,
      providerMessageId: data.id,
    };
  }

  private async sendViaEsms(
    normalizedPhoneE164: string,
    content: string,
  ): Promise<SmsOtpDeliveryResult> {
    const apiKey = this.configService.get<string>('ESMS_API_KEY')?.trim() ?? '';
    const secretKey = this.configService.get<string>('ESMS_SECRET_KEY')?.trim() ?? '';
    const brandname = this.configService.get<string>('ESMS_BRANDNAME')?.trim() ?? '';
    const configuredType = this.configService.get<string>('ESMS_SMS_TYPE')?.trim();
    const smsType = configuredType || (brandname ? '2' : '8');
    const sandbox = this.isTruthy(this.configService.get<string>('ESMS_SANDBOX'));

    const payload: Record<string, string> = {
      ApiKey: apiKey,
      SecretKey: secretKey,
      Phone: this.toDomesticVnPhone(normalizedPhoneE164),
      Content: content,
      SmsType: smsType,
    };
    if (brandname) {
      payload.Brandname = brandname;
    }
    if (sandbox) {
      payload.Sandbox = '1';
    }

    let response: Response;
    try {
      response = await fetch(
        'https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10_000),
        },
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      this.logger.error(`eSMS request failed for ${this.maskPhone(normalizedPhoneE164)}: ${reason}`);
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể kết nối cổng gửi tin nhắn eSMS.vn. Vui lòng thử lại sau.',
        detail: `eSMS network error: ${reason}`,
      });
    }

    const data = (await response.json().catch(() => ({}))) as EsmsSendResponse;
    if (!response.ok || String(data.CodeResult) !== '100') {
      const errCode = String(data.CodeResult ?? response.status);
      const errMsg = data.ErrorMessage || `HTTP ${response.status}`;
      this.logger.warn(
        `eSMS rejected OTP to ${this.maskPhone(normalizedPhoneE164)}: CodeResult=${errCode}, ErrorMessage=${errMsg}`,
      );
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Gửi tin nhắn OTP qua eSMS.vn không thành công. Vui lòng kiểm tra cấu hình hoặc số dư tài khoản SMS.',
        detail: `eSMS CodeResult=${errCode}: ${errMsg}`,
      });
    }

    this.logger.log(
      `Delivered OTP via eSMS (sandbox=${sandbox}) to ${this.maskPhone(normalizedPhoneE164)} (SMSID=${data.SMSID ?? 'n/a'})`,
    );
    return {
      provider: 'esms',
      delivered: !sandbox,
      providerMessageId: data.SMSID,
    };
  }

  private async sendViaSpeedSms(
    normalizedPhoneE164: string,
    content: string,
  ): Promise<SmsOtpDeliveryResult> {
    const token = this.configService.get<string>('SPEEDSMS_ACCESS_TOKEN')?.trim() ?? '';
    const smsType = Number(this.configService.get<number>('SPEEDSMS_SMS_TYPE') ?? 2);
    const sender = this.configService.get<string>('SPEEDSMS_SENDER')?.trim() ?? '';
    const authHeader = `Basic ${Buffer.from(`${token}:x`).toString('base64')}`;

    let response: Response;
    try {
      response = await fetch('https://api.speedsms.vn/index.php/sms/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify({
          to: [this.toSpeedSmsPhone(normalizedPhoneE164)],
          content,
          sms_type: smsType,
          sender,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      this.logger.error(`SpeedSMS request failed for ${this.maskPhone(normalizedPhoneE164)}: ${reason}`);
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể kết nối cổng gửi tin nhắn SpeedSMS.vn. Vui lòng thử lại sau.',
        detail: `SpeedSMS network error: ${reason}`,
      });
    }

    const data = (await response.json().catch(() => ({}))) as SpeedSmsSendResponse;
    if (!response.ok || data.status !== 'success' || String(data.code) !== '00') {
      const errCode = String(data.code ?? response.status);
      const errMsg = data.message || `HTTP ${response.status}`;
      this.logger.warn(
        `SpeedSMS rejected OTP to ${this.maskPhone(normalizedPhoneE164)}: code=${errCode}, message=${errMsg}`,
      );
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Gửi tin nhắn OTP qua SpeedSMS.vn không thành công. Vui lòng kiểm tra token, sender hoặc số dư.',
        detail: `SpeedSMS code=${errCode}: ${errMsg}`,
      });
    }

    this.logger.log(
      `Delivered OTP via SpeedSMS to ${this.maskPhone(normalizedPhoneE164)} (tranId=${data.data?.tranId ?? 'n/a'})`,
    );
    return {
      provider: 'speedsms',
      delivered: true,
      providerMessageId: data.data?.tranId != null ? String(data.data.tranId) : undefined,
    };
  }
}

