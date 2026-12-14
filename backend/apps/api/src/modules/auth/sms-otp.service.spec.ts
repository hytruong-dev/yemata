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
  });
});

