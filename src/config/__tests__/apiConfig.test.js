import { describe, expect, it, vi, beforeEach } from 'vitest';

// apiConfig 在模块加载时读取 import.meta.env，通过 stubEnv + 重载模块分别覆盖两种运行形态
describe('apiConfig dev 基础地址', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it('Mock 模式使用同源 /stu', async () => {
    vi.stubEnv('VITE_USE_MOCK', '1');
    const { getApiBaseUrl } = await import('../apiConfig.js');
    expect(getApiBaseUrl()).toBe('/stu');
  });

  it('真实后端模式仍使用同源 /stu（经 Vite 代理转发，避免跨站丢 session cookie）', async () => {
    vi.stubEnv('VITE_USE_MOCK', '0');
    vi.stubEnv('VITE_API_TARGET', 'http://localhost:8851');
    const { getApiBaseUrl, buildApiUrl } = await import('../apiConfig.js');
    expect(getApiBaseUrl()).toBe('/stu');
    expect(buildApiUrl('/saveHcMark')).toBe('/stu/saveHcMark');
  });

  it('显式配置远程后端时也不回退为跨站直连绝对地址', async () => {
    vi.stubEnv('VITE_USE_MOCK', '0');
    vi.stubEnv('VITE_API_TARGET', 'http://117.72.14.166:9002');
    const { getApiBaseUrl, buildApiUrl } = await import('../apiConfig.js');
    expect(getApiBaseUrl()).toBe('/stu');
    expect(buildApiUrl('/login')).toBe('/stu/login');
  });
});
