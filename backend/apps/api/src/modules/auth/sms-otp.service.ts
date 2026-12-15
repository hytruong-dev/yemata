import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { YEMATA_ERROR_CODES } from '@yemata/shared';

export type SmsOtpProvider =
  | 'vonage'
  | 'zalo_zns'
  | 'telegram'
  | 'android_gateway'
  | 'esms'
  | 'speedsms'
  | 'console';

const VONAGE_SMS_ENDPOINT = 'https://rest.nexmo.com/sms/json';
const ZALO_ZNS_ENDPOINT = 'https://business.openapi.zalo.me/message/template';
const ANDROID_SMS_GATEWAY_ENDPOINT = 'https://api.sms-gate.app/3rdparty/v1/messages';
const TELEGRAM_API_BASE = 'https://api.telegram.org';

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

interface ZaloZnsSendResponse {
  error?: number;
  message?: string;
  data?: {
    msg_id?: string;
    sent_time?: string;
  };
}

interface VonageSmsSendResponse {
  messages?: Array<{
    status?: string;
    'message-id'?: string;
    'error-text'?: string;
  }>;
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
    const hasVonage = this.hasVonageCredentials();
    const hasZaloZns = this.hasZaloZnsCredentials();
    const hasTelegram = this.hasTelegramCredentials();
    const hasAndroidGateway = this.hasAndroidGatewayCredentials();
    const hasEsms = this.hasEsmsCredentials();
    const hasSpeedSms = Boolean(this.configService.get<string>('SPEEDSMS_ACCESS_TOKEN')?.trim());
    const requireReal =
      this.isTruthy(this.configService.get<string>('SMS_REQUIRE_REAL')) ||
      this.configService.get<string>('NODE_ENV') === 'production';

    let selected: SmsOtpProvider;
    if (driver === 'vonage') {
      if (!hasVonage) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message:
            'Cổng SMS Vonage chưa được cấu hình đầy đủ (thiếu VONAGE_API_KEY / VONAGE_API_SECRET).',
          detail: 'SMS_DRIVER=vonage selected without VONAGE_API_KEY and VONAGE_API_SECRET.',
        });
      }
      selected = 'vonage';
    } else if (driver === 'zalo_zns') {
      if (!hasZaloZns) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message:
            'Zalo ZNS chưa được cấu hình đầy đủ (thiếu ZALO_OA_ACCESS_TOKEN hoặc ZALO_ZNS_TEMPLATE_ID).',
          detail: 'SMS_DRIVER=zalo_zns selected without ZALO_OA_ACCESS_TOKEN and ZALO_ZNS_TEMPLATE_ID.',
        });
      }
      selected = 'zalo_zns';
    } else if (driver === 'telegram') {
      if (!hasTelegram) {
        throw new ServiceUnavailableException({
          code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
          message:
            'Telegram Bot OTP chưa được cấu hình (thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID).',
          detail: 'SMS_DRIVER=telegram selected without TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.',
        });
      }
      selected = 'telegram';
    } else if (driver === 'android_gateway') {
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
    } else if (hasVonage) {
      selected = 'vonage';
    } else if (hasZaloZns) {
      selected = 'zalo_zns';
    } else if (hasAndroidGateway) {
      selected = 'android_gateway';
    } else if (hasEsms) {
      selected = 'esms';
    } else if (hasSpeedSms) {
      selected = 'speedsms';
    } else if (hasTelegram) {
      selected = 'telegram';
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

    if (provider === 'vonage') {
      return this.sendViaVonage(normalizedPhoneE164, content);
    }
    if (provider === 'zalo_zns') {
      return this.sendViaZaloZns(normalizedPhoneE164, code);
    }
    if (provider === 'telegram') {
      return this.sendViaTelegram(normalizedPhoneE164, code);
    }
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

  private hasVonageCredentials(): boolean {
    const apiKey = this.configService.get<string>('VONAGE_API_KEY')?.trim();
    const apiSecret = this.configService.get<string>('VONAGE_API_SECRET')?.trim();
    return Boolean(apiKey && apiSecret);
  }

  private hasZaloZnsCredentials(): boolean {
    const token = this.configService.get<string>('ZALO_OA_ACCESS_TOKEN')?.trim();
    const templateId = this.configService.get<string>('ZALO_ZNS_TEMPLATE_ID')?.trim();
    return Boolean(token && templateId);
  }

  private hasTelegramCredentials(): boolean {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim();
    const chatId = this.configService.get<string>('TELEGRAM_CHAT_ID')?.trim();
    return Boolean(token && chatId);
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

  private async sendViaVonage(
    normalizedPhoneE164: string,
    content: string,
  ): Promise<SmsOtpDeliveryResult> {
    const apiKey = this.configService.get<string>('VONAGE_API_KEY')?.trim() ?? '';
    const apiSecret = this.configService.get<string>('VONAGE_API_SECRET')?.trim() ?? '';
    const from = this.configService.get<string>('VONAGE_FROM')?.trim() || 'YEMATA';
    const body = new URLSearchParams({
      api_key: apiKey,
      api_secret: apiSecret,
      from,
      to: this.toSpeedSmsPhone(normalizedPhoneE164),
      text: content,
    });

    let response: Response;
    try {
      response = await fetch(VONAGE_SMS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      this.logger.error(`Vonage request failed for ${this.maskPhone(normalizedPhoneE164)}: ${reason}`);
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể kết nối cổng gửi tin nhắn Vonage. Vui lòng thử lại sau.',
        detail: `Vonage network error: ${reason}`,
      });
    }

    const data = (await response.json().catch(() => ({}))) as VonageSmsSendResponse;
    const msg = data.messages?.[0];
    if (!response.ok || !msg || String(msg.status) !== '0') {
      const errCode = String(msg?.status ?? response.status);
      const errMsg = msg?.['error-text'] || `HTTP ${response.status}`;
      this.logger.warn(
        `Vonage rejected OTP to ${this.maskPhone(normalizedPhoneE164)}: status=${errCode}, error=${errMsg}`,
      );
      const isNonWhitelisted = errMsg.toLowerCase().includes('non white-listed');
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: isNonWhitelisted
          ? 'Tài khoản Vonage Trial chỉ gửi được tới SĐT đã verify/whitelist trong Vonage Dashboard.'
          : 'Gửi tin nhắn OTP qua Vonage không thành công. Kiểm tra VONAGE_API_KEY, VONAGE_API_SECRET hoặc số dư credit.',
        detail: `Vonage status=${errCode}: ${errMsg}`,
      });
    }

    this.logger.log(
      `Delivered OTP via Vonage to ${this.maskPhone(normalizedPhoneE164)} (message-id=${msg['message-id'] ?? 'n/a'})`,
    );
    return {
      provider: 'vonage',
      delivered: true,
      providerMessageId: msg['message-id'],
    };
  }

  private async sendViaZaloZns(
    normalizedPhoneE164: string,
    code: string,
  ): Promise<SmsOtpDeliveryResult> {
    const token = this.configService.get<string>('ZALO_OA_ACCESS_TOKEN')?.trim() ?? '';
    const templateId = this.configService.get<string>('ZALO_ZNS_TEMPLATE_ID')?.trim() ?? '';
    const otpParam = this.configService.get<string>('ZALO_ZNS_OTP_PARAM')?.trim() || 'otp';
    const mode = (this.configService.get<string>('ZALO_ZNS_MODE') ?? 'development').trim().toLowerCase();

    const payload: Record<string, unknown> = {
      phone: this.toSpeedSmsPhone(normalizedPhoneE164),
      template_id: templateId,
      template_data: { [otpParam]: code },
      tracking_id: `ymt_${Date.now()}`,
    };
    if (mode === 'development') {
      payload.mode = 'development';
    }

    let response: Response;
    try {
      response = await fetch(ZALO_ZNS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          access_token: token,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      this.logger.error(`Zalo ZNS request failed for ${this.maskPhone(normalizedPhoneE164)}: ${reason}`);
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể kết nối Zalo Business ZNS API. Vui lòng thử lại sau.',
        detail: `Zalo ZNS network error: ${reason}`,
      });
    }

    const data = (await response.json().catch(() => ({}))) as ZaloZnsSendResponse;
    if (!response.ok || Number(data.error) !== 0) {
      const errCode = Number(data.error ?? response.status);
      const errMsg = data.message || `HTTP ${response.status}`;
      this.logger.warn(
        `Zalo ZNS rejected OTP to ${this.maskPhone(normalizedPhoneE164)}: error=${errCode}, message=${errMsg}`,
      );
      const userMessage =
        errCode === -124
          ? 'Zalo OA access_token đã hết hạn hoặc không hợp lệ. Vui lòng làm mới token.'
          : errCode === -115
            ? 'Tài khoản Zalo ZNS đã hết hạn mức/số dư gửi tin.'
            : errCode === -109
              ? 'ZALO_ZNS_TEMPLATE_ID không tồn tại hoặc chưa được Zalo duyệt.'
              : 'Gửi OTP qua Zalo ZNS thất bại. Kiểm tra Zalo OA đã xác thực, template hoặc SĐT nhận.';
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: userMessage,
        detail: `Zalo ZNS error=${errCode}: ${errMsg}`,
      });
    }

    this.logger.log(
      `Delivered OTP via Zalo ZNS (mode=${mode}) to ${this.maskPhone(normalizedPhoneE164)} (msg_id=${data.data?.msg_id ?? 'n/a'})`,
    );
    return {
      provider: 'zalo_zns',
      delivered: true,
      providerMessageId: data.data?.msg_id,
    };
  }

  private async sendViaTelegram(
    normalizedPhoneE164: string,
    code: string,
  ): Promise<SmsOtpDeliveryResult> {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim() ?? '';
    const chatId = this.configService.get<string>('TELEGRAM_CHAT_ID')?.trim() ?? '';
    const endpoint = `${TELEGRAM_API_BASE}/bot${encodeURIComponent(token)}/sendMessage`;

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: [
            '🍺 YÊMATA — Mã xác thực OTP',
            `SĐT: ${normalizedPhoneE164}`,
            `Mã OTP: ${code}`,
            'Hiệu lực: 5 phút. Không chia sẻ mã này cho bất kỳ ai.',
          ].join('\n'),
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      this.logger.error(`Telegram OTP request failed for ${this.maskPhone(normalizedPhoneE164)}: ${reason}`);
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Không thể kết nối Telegram Bot API. Vui lòng kiểm tra mạng.',
        detail: `Telegram network error: ${reason}`,
      });
    }

    const data = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (!response.ok || !data.ok) {
      const errDesc = data.description || `HTTP ${response.status}`;
      this.logger.warn(`Telegram rejected OTP for ${this.maskPhone(normalizedPhoneE164)}: ${errDesc}`);
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'Gửi OTP qua Telegram thất bại. Kiểm tra TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID và đảm bảo đã bấm /start với bot.',
        detail: `Telegram API error: ${errDesc}`,
      });
    }

    this.logger.log(
      `Delivered OTP via Telegram to ${this.maskPhone(normalizedPhoneE164)} (message_id=${data.result?.message_id ?? 'n/a'})`,
    );
    return {
      provider: 'telegram',
      delivered: true,
      providerMessageId: data.result?.message_id != null ? String(data.result.message_id) : undefined,
    };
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

    if ((smsType === 3 || smsType === 5) && !sender) {
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message:
          smsType === 5
            ? 'Thiếu SPEEDSMS_SENDER (Device ID từ app SpeedSMS Android khi dùng SPEEDSMS_SMS_TYPE=5).'
            : 'Thiếu SPEEDSMS_SENDER (tên Brandname đã duyệt khi dùng SPEEDSMS_SMS_TYPE=3).',
        detail: `SPEEDSMS_SMS_TYPE=${smsType} requires non-empty SPEEDSMS_SENDER.`,
      });
    }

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
      const isSenderMissing =
        errCode === '200' || errMsg.toLowerCase().includes('sender not found');
      const isLowBalance = errCode === '300';
      const userMessage = isSenderMissing
        ? 'Tài khoản SpeedSMS chưa có Nguồn gửi (Brandname hoặc Device ID Android). Vui lòng gắn Device ID (SPEEDSMS_SMS_TYPE=5) hoặc kích hoạt nguồn gửi trên connect.speedsms.vn.'
        : isLowBalance
          ? 'Tài khoản SpeedSMS không đủ số dư để gửi tin nhắn OTP.'
          : 'Gửi tin nhắn OTP qua SpeedSMS.vn không thành công. Vui lòng kiểm tra token, sender hoặc số dư.';
      throw new ServiceUnavailableException({
        code: YEMATA_ERROR_CODES.SERVICE_UNAVAILABLE,
        message: userMessage,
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

