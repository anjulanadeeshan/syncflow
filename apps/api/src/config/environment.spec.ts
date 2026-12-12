import { describe, expect, it } from 'vitest';
import { validateEnvironment } from './environment.js';

const productionEnvironment = {
  NODE_ENV: 'production',
  PORT: '3001',
  CORS_ORIGIN: 'https://app.syncflow.example',
  DATABASE_URL: 'postgresql://user:password@database.example/syncflow',
  AUTH_ACCESS_SECRET: 'access-secret-with-at-least-32-characters',
  AUTH_REFRESH_SECRET: 'refresh-secret-with-at-least-32-characters',
  INVITATION_TOKEN_SECRET: 'invitation-secret-with-at-least-32-chars',
  WEB_URL: 'https://app.syncflow.example',
  MAIL_PROVIDER: 'smtp',
  SMTP_HOST: 'smtp.example',
  MAIL_FROM: 'SyncFlow <no-reply@syncflow.example>',
};

describe('validateEnvironment', () => {
  it('rejects misspelled runtime environments that could disable secure cookies', () => {
    expect(() =>
      validateEnvironment({
        ...productionEnvironment,
        NODE_ENV: 'prodution',
      }),
    ).toThrow(/NODE_ENV/);
  });

  it('trusts no proxy by default and only a small whole number of hops', () => {
    expect(validateEnvironment(productionEnvironment).TRUST_PROXY_HOPS).toBe(0);
    expect(
      validateEnvironment({ ...productionEnvironment, TRUST_PROXY_HOPS: '2' })
        .TRUST_PROXY_HOPS,
    ).toBe(2);
    for (const value of ['-1', '1.5', '6', 'true']) {
      expect(() =>
        validateEnvironment({
          ...productionEnvironment,
          TRUST_PROXY_HOPS: value,
        }),
      ).toThrow(/TRUST_PROXY_HOPS/);
    }
  });

  it('accepts exact comma-separated HTTP origins', () => {
    const result = validateEnvironment({
      ...productionEnvironment,
      CORS_ORIGIN:
        'https://app.syncflow.example,https://admin.syncflow.example',
    });

    expect(result.CORS_ORIGIN).toBe(
      'https://app.syncflow.example,https://admin.syncflow.example',
    );
  });

  it('rejects wildcard origins with cookie authentication', () => {
    expect(() =>
      validateEnvironment({
        ...productionEnvironment,
        CORS_ORIGIN: '*',
      }),
    ).toThrow(/wildcard/i);
  });

  it('rejects development and placeholder secrets in production', () => {
    expect(() =>
      validateEnvironment({
        ...productionEnvironment,
        AUTH_ACCESS_SECRET: 'local-development-access-secret-change-me',
      }),
    ).toThrow(/placeholder secrets/i);
  });
});
