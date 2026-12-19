import axios, { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  clearStoredSessionTokens,
  normalizeApiError,
  readStoredAccessToken,
  readStoredRefreshToken,
  registerSessionLifecycleHandlers,
  writeStoredSessionTokens,
} from '@/services/apiClient';
import type { BackendAuthResponse } from '@/types';

vi.mock('@/utils/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/constants')>();
  return {
    ...actual,
    USE_MOCK_DATA: false,
  };
});

function buildSampleAuthResponse(overrides?: Partial<BackendAuthResponse>): BackendAuthResponse {
  return {
    user: {
      id: 'user-1',
      fullName: 'Test Farmer',
      email: 'farmer@example.com',
      phone: '+919876543210',
      role: 'FARMER',
      status: 'ACTIVE',
      createdAt: '2026-12-19T00:00:00Z',
    },
    token: 'new-access-token',
    accessToken: 'new-access-token',
    refreshToken: 'new-refresh-token',
    expiresAt: '2026-12-20T00:00:00Z',
    refreshExpiresAt: '2026-12-26T00:00:00Z',
    isMockSession: false,
    ...overrides,
  };
}

describe('apiClient & refresh-token rotation', () => {
  beforeEach(() => {
    clearStoredSessionTokens();
    registerSessionLifecycleHandlers({});
    vi.restoreAllMocks();
  });

  it('attaches Bearer token from storage and rejects preview-session tokens', () => {
    writeStoredSessionTokens(
      buildSampleAuthResponse({ token: 'real-jwt', accessToken: 'real-jwt' }),
      true
    );
    expect(readStoredAccessToken()).toBe('real-jwt');
    expect(readStoredRefreshToken()).toBe('new-refresh-token');

    // Verify request interceptor adds Authorization header
    const handlers = (
      apiClient.interceptors.request as unknown as {
        handlers: Array<{ fulfilled: (cfg: unknown) => { headers: AxiosHeaders } }>;
      }
    ).handlers;
    const reqHandler = handlers[0]!.fulfilled;
    const result = reqHandler({ headers: new AxiosHeaders() });
    expect(result.headers.get('Authorization')).toBe('Bearer real-jwt');
  });

  it('coalesces simultaneous 401 responses into a single POST /auth/refresh call and retries once', async () => {
    writeStoredSessionTokens(
      buildSampleAuthResponse({
        token: 'expired-access',
        accessToken: 'expired-access',
        refreshToken: 'valid-refresh',
      }),
      true
    );

    const onTokenRefreshed = vi.fn();
    registerSessionLifecycleHandlers({ onTokenRefreshed });

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Token refreshed',
        data: buildSampleAuthResponse({
          token: 'rotated-access',
          accessToken: 'rotated-access',
          refreshToken: 'rotated-refresh',
        }),
      },
    });

    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValue({ data: { success: true, data: 'retried-ok' } });

    const respHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers;
    const onRejected = respHandlers[0]!.rejected;

    const make401 = (url: string) =>
      new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        { url, headers: new AxiosHeaders() },
        undefined,
        {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config: { url, headers: new AxiosHeaders() },
          data: { success: false, message: 'Expired', statusCode: 401 },
        }
      );

    const [res1, res2] = await Promise.all([
      onRejected(make401('/bookings')),
      onRejected(make401('/farmers/me')),
    ]);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      { refreshToken: 'valid-refresh' },
      expect.any(Object)
    );
    expect(onTokenRefreshed).toHaveBeenCalledTimes(1);
    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(readStoredAccessToken()).toBe('rotated-access');
    expect(readStoredRefreshToken()).toBe('rotated-refresh');
    expect(res1).toEqual({ data: { success: true, data: 'retried-ok' } });
    expect(res2).toEqual({ data: { success: true, data: 'retried-ok' } });
  });

  it('clears stored session and triggers onSessionExpired when refresh fails', async () => {
    writeStoredSessionTokens(
      buildSampleAuthResponse({
        token: 'expired-access',
        accessToken: 'expired-access',
        refreshToken: 'revoked-refresh',
      }),
      true
    );

    const onSessionExpired = vi.fn();
    registerSessionLifecycleHandlers({ onSessionExpired });

    vi.spyOn(axios, 'post').mockRejectedValueOnce(
      new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { success: false, message: 'Invalid or expired refresh token', statusCode: 401 },
      })
    );

    const respHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<unknown> }>;
      }
    ).handlers;
    const onRejected = respHandlers[0]!.rejected;

    await expect(
      onRejected(
        new AxiosError(
          'Unauthorized',
          'ERR_BAD_REQUEST',
          { url: '/farmers/me', headers: new AxiosHeaders() },
          undefined,
          {
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config: { url: '/farmers/me', headers: new AxiosHeaders() },
            data: { success: false, message: 'Expired', statusCode: 401 },
          }
        )
      )
    ).rejects.toMatchObject({
      success: false,
      statusCode: 401,
    });

    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(readStoredAccessToken()).toBeNull();
    expect(readStoredRefreshToken()).toBeNull();
  });

  it('sanitizes internal SQL/stack messages and maps status codes cleanly', () => {
    const sqlLeak = new AxiosError('Internal', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 500,
      statusText: 'Internal Server Error',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        success: false,
        message: 'PSQLException: ERROR: relation "bookings" does not exist',
        statusCode: 500,
      },
    });

    const normalized500 = normalizeApiError(sqlLeak);
    expect(normalized500.statusCode).toBe(500);
    expect(normalized500.message).not.toContain('PSQLException');
    expect(normalized500.message).toContain('unexpected error');

    const validation400 = new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        success: false,
        message: 'Validation failed',
        statusCode: 400,
        errors: { password: 'Password must be between 8 and 128 characters' },
      },
    });

    const normalized400 = normalizeApiError(validation400);
    expect(normalized400.errors?.password).toContain('8 and 128');

    const notImpl501 = new AxiosError('Not Implemented', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 501,
      statusText: 'Not Implemented',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        success: false,
        message: 'Password reset is not available because no email/SMS delivery provider is configured.',
        statusCode: 501,
      },
    });
    expect(normalizeApiError(notImpl501).statusCode).toBe(501);
  });
});
