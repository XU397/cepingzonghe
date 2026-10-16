import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOGIN_CONFIG_TARGET,
  assertRealBackendProxyTargets,
  isLocalTarget,
  resolveLoginConfigTarget,
  stripProxySetCookieDomain,
} from '../viteProxyTargets.js';

describe('Vite login page config proxy target', () => {
  it('defaults to the public admin backend instead of the student API backend', () => {
    expect(resolveLoginConfigTarget({ VITE_API_TARGET: 'http://student-api.example' })).toBe(
      DEFAULT_LOGIN_CONFIG_TARGET
    );
  });

  it('uses VITE_LOGIN_CONFIG_TARGET when provided', () => {
    expect(
      resolveLoginConfigTarget({
        VITE_LOGIN_CONFIG_TARGET: 'http://login-config.example',
        VITE_ADMIN_API_TARGET: 'http://admin.example',
      })
    ).toBe('http://login-config.example');
  });

  it('falls back to VITE_ADMIN_API_TARGET before the built-in default', () => {
    expect(resolveLoginConfigTarget({ VITE_ADMIN_API_TARGET: 'http://admin.example' })).toBe(
      'http://admin.example'
    );
  });
});

describe('真实后端模式 dev server 地址守卫', () => {
  it('缺 VITE_API_TARGET 与登录配置地址时拒绝启动', () => {
    expect(() => assertRealBackendProxyTargets({})).toThrowError(/VITE_API_TARGET/);
  });

  it('仅缺登录配置地址时点名 VITE_LOGIN_CONFIG_TARGET', () => {
    expect(() =>
      assertRealBackendProxyTargets({ VITE_API_TARGET: 'http://localhost:8851' })
    ).toThrowError(/VITE_LOGIN_CONFIG_TARGET/);
  });

  it('本地地址配齐时放行', () => {
    expect(() =>
      assertRealBackendProxyTargets({
        VITE_API_TARGET: 'http://localhost:8851',
        VITE_LOGIN_CONFIG_TARGET: 'http://localhost:8851',
      })
    ).not.toThrow();
  });

  it('VITE_ADMIN_API_TARGET 可替代 VITE_LOGIN_CONFIG_TARGET', () => {
    expect(() =>
      assertRealBackendProxyTargets({
        VITE_API_TARGET: 'http://localhost:8851',
        VITE_ADMIN_API_TARGET: 'http://localhost:8851',
      })
    ).not.toThrow();
  });

  it('显式写明远程地址时放行（只拦没写，不拦写明连远程）', () => {
    expect(() =>
      assertRealBackendProxyTargets({
        VITE_API_TARGET: 'http://117.72.14.166:9002',
        VITE_LOGIN_CONFIG_TARGET: 'http://117.72.14.166:8777',
      })
    ).not.toThrow();
  });
});

describe('isLocalTarget', () => {
  it('识别本机地址（含尾斜杠形态）', () => {
    expect(isLocalTarget('http://localhost:8851')).toBe(true);
    expect(isLocalTarget('http://127.0.0.1:9002/')).toBe(true);
  });

  it('远程地址返回 false', () => {
    expect(isLocalTarget('http://117.72.14.166:9002')).toBe(false);
  });
});

describe('stripProxySetCookieDomain', () => {
  it('剥离 Domain 属性并保留其余指令（大小写不敏感）', () => {
    expect(
      stripProxySetCookieDomain(['sid=abc; Domain=117.72.14.166; Path=/; HttpOnly'])
    ).toEqual(['sid=abc; Path=/; HttpOnly']);
    expect(
      stripProxySetCookieDomain(['sid=abc; domain=localhost; Path=/'])
    ).toEqual(['sid=abc; Path=/']);
  });

  it('无 Domain 属性的 cookie 原样保留', () => {
    expect(stripProxySetCookieDomain(['sid=abc; Path=/; HttpOnly'])).toEqual([
      'sid=abc; Path=/; HttpOnly',
    ]);
  });
});
