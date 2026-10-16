export const DEFAULT_API_TARGET = 'http://117.72.14.166:9002';
export const DEFAULT_LOGIN_CONFIG_TARGET = 'http://117.72.14.166:8777';

export function resolveLoginConfigTarget(env = {}) {
  return env.VITE_LOGIN_CONFIG_TARGET || env.VITE_ADMIN_API_TARGET || DEFAULT_LOGIN_CONFIG_TARGET;
}

const LOCAL_TARGET_PATTERN = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

// 判断代理目标是否为本机地址（用于启动横幅的远程环境提示）
export function isLocalTarget(target) {
  if (!target) return false;
  const normalized = String(target).replace(/\/+$/, '');
  try {
    return LOCAL_TARGET_PATTERN.test(new URL(normalized).host);
  } catch {
    return LOCAL_TARGET_PATTERN.test(normalized);
  }
}

// 真实后端模式下 dev server 必须显式写明后端地址（复盘 2026-10-14 第 1 项）：
// 历史上缺省会静默回落到远程默认值（117.72.14.166），曾造成一次对生产环境的误登录。
// 显式配置远程地址是允许的——只拦「没写」，不拦「写明连远程」。
export function assertRealBackendProxyTargets(env = {}) {
  const missing = [];
  if (!env.VITE_API_TARGET) missing.push('VITE_API_TARGET');
  if (!env.VITE_LOGIN_CONFIG_TARGET && !env.VITE_ADMIN_API_TARGET) {
    missing.push('VITE_LOGIN_CONFIG_TARGET');
  }
  if (missing.length === 0) return;
  throw new Error(
    [
      '[vite.config] 真实后端模式（VITE_USE_MOCK=0）缺少显式后端地址，拒绝启动：',
      `缺失：${missing.join('、')}`,
      '（不写会静默回落到远程默认值 117.72.14.166，此前已因此发生过一次对生产环境的误登录）',
      '示例（本地隔离后端）：VITE_API_TARGET=http://localhost:8851 VITE_LOGIN_CONFIG_TARGET=http://localhost:8851',
      '示例（远程，明确知晓后允许）：VITE_API_TARGET=http://117.72.14.166:9002 VITE_LOGIN_CONFIG_TARGET=http://117.72.14.166:8777',
      '可写入 .env.local（git 已忽略）或 .env.development。',
    ].join('\n')
  );
}

// 代理转发 Set-Cookie 时剥离 Domain 属性：后端若显式设置 Domain（如 Domain=117.72.14.166），
// 浏览器会因响应域名（dev server 的 localhost）与 Domain 不匹配而拒绝该 cookie，会话随之断供。
export function stripProxySetCookieDomain(setCookieValues) {
  return setCookieValues.map(value => value.replace(/;\s*Domain=[^;]*/gi, ''));
}
