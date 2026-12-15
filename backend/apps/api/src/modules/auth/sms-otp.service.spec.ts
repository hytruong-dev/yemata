import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SmsOtpService } from './sms-otp.service';

function makeService(overrides: Record<string, unknown> = {}) {
  const config = new ConfigService({
    NODE_ENV: 'development',
    SMS_DRIVER: 'auto',
    SMS_REQUIRE_REAL: 'false',
    ...overrides,
  });
  return new SmsOtpService(config);
}

describe('SmsOtpService (Vietnamese SMS OTP Gateway)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('falls back to console in dev when no keys exist, and fails closed when real SMS is required', () => {
    expect(makeService().resolveProvider()).toBe('console');
    expect(() => makeService({ SMS_REQUIRE_REAL: 'true' }).resolveProvider()).toThrow(
      ServiceUnavailableException,
    );
    expect(() => makeService({ NODE_ENV: 'production' }).resolveProvider()).toThrow(
      ServiceUnavailableException,
    );
  });

  it('auto-selects eSMS or SpeedSMS when credentials exist and converts VN phone formats', () => {
    const esmsSvc = makeService({ ESMS_API_KEY: 'k', ESMS_SECRET_KEY: 's' });
    expect(esmsSvc.resolveProvider()).toBe('esms');
    expect(esmsSvc.toDomesticVnPhone('+84334881329')).toBe('0334881329');

    const speedSvc = makeService({ SPEEDSMS_ACCESS_TOKEN: 'tok' });
    expect(speedSvc.resolveProvider()).toBe('speedsms');
    expect(speedSvc.toSpeedSmsPhone('+84334881329')).toBe('84334881329');

    const androidSvc = makeService({
      ANDROID_SMS_GATEWAY_USERNAME: 'u1',
      ANDROID_SMS_GATEWAY_PASSWORD: 'p1',
    });
    expect(androidSvc.resolveProvider()).toBe('android_gateway');

    const tgSvc = makeService({
      TELEGRAM_BOT_TOKEN: '12345:abc',
      TELEGRAM_CHAT_ID: '998877',
    });
    expect(tgSvc.resolveProvider()).toBe('telegram');

    const zaloSvc = makeService({
      ZALO_OA_ACCESS_TOKEN: 'zalo_tok',
      ZALO_ZNS_TEMPLATE_ID: 'tpl_123',
    });
    expect(zaloSvc.resolveProvider()).toBe('zalo_zns');

    const vonageSvc = makeService({
      VONAGE_API_KEY: 'von_key',
      VONAGE_API_SECRET: 'von_sec',
    });
    expect(vonageSvc.resolveProvider()).toBe('vonage');
  });

  it('delivers SMS OTP via Vonage REST API and maps Non White-listed Destination errors', async () => {
    const missingKeySvc = makeService({
      SMS_DRIVER: 'vonage',
      VONAGE_API_KEY: 'only_key',
      VONAGE_API_SECRET: '',
    });
    expect(() => missingKeySvc.resolveProvider()).toThrow(ServiceUnavailableException);

    const svc = makeService({
      SMS_DRIVER: 'vonage',
      VONAGE_API_KEY: 'von_key',
      VONAGE_API_SECRET: 'von_sec',
      VONAGE_FROM: 'YEMATA',
    });

    const okFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          'message-count': '1',
          messages: [{ to: '84334881329', 'message-id': 'von-001', status: '0' }],
        }),
        { status: 200 },
      ),
    );
    const res = await svc.sendOtp('+84334881329', '556677');
    expect(res).toEqual({
      provider: 'vonage',
      delivered: true,
      providerMessageId: 'von-001',
    });
    const [url, init] = okFetch.mock.calls[0]!;
    expect(url).toBe('https://rest.nexmo.com/sms/json');
    expect(String(init?.body)).toContain('to=84334881329');
    expect(String(init?.body)).toContain('from=YEMATA');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          messages: [{ status: '29', 'error-text': 'Non White-listed Destination' }],
        }),
        { status: 200 },
      ),
    );
    await expect(svc.sendOtp('+84334881329', '556677')).rejects.toThrow(/whitelist/);
  });

  it('delivers OTP via Zalo ZNS template endpoint and handles OA error codes', async () => {
    const missingTplSvc = makeService({
      SMS_DRIVER: 'zalo_zns',
      ZALO_OA_ACCESS_TOKEN: 'zalo_tok',
      ZALO_ZNS_TEMPLATE_ID: '',
    });
    expect(() => missingTplSvc.resolveProvider()).toThrow(ServiceUnavailableException);

    const svc = makeService({
      SMS_DRIVER: 'zalo_zns',
      ZALO_OA_ACCESS_TOKEN: 'zalo_oa_tok',
      ZALO_ZNS_TEMPLATE_ID: '7895417a7d3f',
      ZALO_ZNS_OTP_PARAM: 'otp',
      ZALO_ZNS_MODE: 'development',
    });

    const okFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 0,
          message: 'Success',
          data: { msg_id: 'zns-msg-001', sent_time: '1700000000000' },
        }),
        { status: 200 },
      ),
    );
    const res = await svc.sendOtp('+84334881329', '654321');
    expect(res).toEqual({
      provider: 'zalo_zns',
      delivered: true,
      providerMessageId: 'zns-msg-001',
    });
    const [url, init] = okFetch.mock.calls[0]!;
    expect(url).toBe('https://business.openapi.zalo.me/message/template');
    expect((init?.headers as Record<string, string>).access_token).toBe('zalo_oa_tok');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      mode: 'development',
      phone: '84334881329',
      template_id: '7895417a7d3f',
      template_data: { otp: '654321' },
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: -124, message: 'Access token invalid' }), {
        status: 200,
      }),
    );
    await expect(svc.sendOtp('+84334881329', '654321')).rejects.toThrow(
      /access_token/,
    );
  });

  it('delivers free real OTP via Telegram Bot API and rejects missing chat id / API failure', async () => {
    const missingChatSvc = makeService({
      SMS_DRIVER: 'telegram',
      TELEGRAM_BOT_TOKEN: '12345:abc',
      TELEGRAM_CHAT_ID: '',
    });
    expect(() => missingChatSvc.resolveProvider()).toThrow(ServiceUnavailableException);

    const svc = makeService({
      SMS_DRIVER: 'telegram',
      TELEGRAM_BOT_TOKEN: '12345:abc_tok',
      TELEGRAM_CHAT_ID: '998877',
    });

    const okFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, result: { message_id: 42 } }), { status: 200 }),
    );
    const res = await svc.sendOtp('+84334881329', '654321');
    expect(res).toEqual({
      provider: 'telegram',
      delivered: true,
      providerMessageId: '42',
    });
    const [url, init] = okFetch.mock.calls[0]!;
    expect(url).toBe('https://api.telegram.org/bot12345%3Aabc_tok/sendMessage');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      chat_id: '998877',
    });
    expect(JSON.parse(String(init?.body)).text).toContain('654321');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, description: 'Forbidden: bot was blocked by the user' }), {
        status: 403,
      }),
    );
    await expect(svc.sendOtp('+84334881329', '654321')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('dispatches real OTP via free Android SMS Gateway (sms-gate.app) with Basic Auth', async () => {
    const svc = makeService({
      SMS_DRIVER: 'android_gateway',
      ANDROID_SMS_GATEWAY_USERNAME: 'gw_user',
      ANDROID_SMS_GATEWAY_PASSWORD: 'gw_pass',
    });

    const okFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'msg-123', state: 'Pending' }), { status: 202 }),
    );

    const res = await svc.sendOtp('+84334881329', '778899');
    expect(res).toEqual({
      provider: 'android_gateway',
      delivered: true,
      providerMessageId: 'msg-123',
    });
    const [url, init] = okFetch.mock.calls[0]!;
    expect(url).toBe('https://api.sms-gate.app/3rdparty/v1/messages');
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from('gw_user:gw_pass').toString('base64')}`);
    expect(JSON.parse(String(init?.body))).toMatchObject({
      phoneNumbers: ['+84334881329'],
    });
  });

  it('dispatches real OTP via eSMS.vn and throws ServiceUnavailableException on gateway rejection', async () => {
    const svc = makeService({
      SMS_DRIVER: 'esms',
      ESMS_API_KEY: 'esms_key',
      ESMS_SECRET_KEY: 'esms_secret',
      ESMS_BRANDNAME: 'YEMATA',
      ESMS_SMS_TYPE: '2',
    });

    const okFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ CodeResult: '100', SMSID: 'sms-999' }), { status: 200 }),
    );

    const res = await svc.sendOtp('+84334881329', '654321');
    expect(res).toEqual({ provider: 'esms', delivered: true, providerMessageId: 'sms-999' });
    expect(okFetch).toHaveBeenCalledOnce();
    const [url, init] = okFetch.mock.calls[0]!;
    expect(url).toContain('SendMultipleMessage_V4_post_json');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      Phone: '0334881329',
      Brandname: 'YEMATA',
      SmsType: '2',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ CodeResult: '103', ErrorMessage: 'Insufficient balance' }), {
        status: 200,
      }),
    );
    await expect(svc.sendOtp('+84334881329', '654321')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('dispatches real OTP via SpeedSMS.vn with Basic Auth and handles error codes', async () => {
    const svc = makeService({
      SMS_DRIVER: 'speedsms',
      SPEEDSMS_ACCESS_TOKEN: 'speed_tok',
      SPEEDSMS_SMS_TYPE: 2,
      SPEEDSMS_SENDER: '',
    });

    const okFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ status: 'success', code: '00', data: { tranId: 123456 } }),
        { status: 200 },
      ),
    );

    const res = await svc.sendOtp('+84334881329', '112233');
    expect(res).toEqual({ provider: 'speedsms', delivered: true, providerMessageId: '123456' });
    const [, init] = okFetch.mock.calls[0]!;
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from('speed_tok:x').toString('base64')}`);
    expect(JSON.parse(String(init?.body))).toMatchObject({
      to: ['84334881329'],
      sms_type: 2,
    });

    const missingDeviceSvc = makeService({
      SMS_DRIVER: 'speedsms',
      SPEEDSMS_ACCESS_TOKEN: 'speed_tok',
      SPEEDSMS_SMS_TYPE: 5,
      SPEEDSMS_SENDER: '',
    });
    await expect(missingDeviceSvc.sendOtp('+84334881329', '112233')).rejects.toThrow(
      ServiceUnavailableException,
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'error', code: 200, message: 'sender not found' }), {
        status: 200,
      }),
    );
    await expect(svc.sendOtp('+84334881329', '112233')).rejects.toThrow(
      /Nguồn gửi/,
    );
  });
});

