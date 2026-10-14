/**
 * HCI-CP-14 guarded vite dev-server launcher (incident follow-up).
 *
 * Root cause of the 2026-10-13 misdirected login (report §6): vite was
 * started WITHOUT VITE_API_TARGET, so the dev proxy silently defaulted to
 * the remote shared backend (DEFAULT_API_TARGET in
 * src/config/viteProxyTargets.js) and one isolated test login travelled to
 * 117.72.14.166:9002. This launcher makes that failure mode impossible to
 * reproduce silently: it refuses to spawn vite unless BOTH proxy targets
 * are explicitly provided, and refuses non-local targets unless the caller
 * consciously opts in with CP14_ALLOW_REMOTE=1 (integration runs must not).
 *
 * Usage (isolated rerun form):
 *   node scripts/integration/cp14-dev-server.mjs [--port 5231]
 *
 * Environment contract (fail-fast on violation):
 *   VITE_USE_MOCK=0                        required
 *   VITE_API_TARGET=http://localhost:8851  required, must be localhost/127.0.0.1
 *   VITE_LOGIN_CONFIG_TARGET=...           required, same local-only rule
 *   CP14_ALLOW_REMOTE=1                    explicit opt-out (audit only)
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { argv, env, exit } from 'node:process';

function fail(reason) {
  console.error('[cp14-dev-server] FAIL-FAST: ' + reason);
  console.error('[cp14-dev-server] isolated reruns must set:');
  console.error('  VITE_USE_MOCK=0 VITE_API_TARGET=http://localhost:8851 VITE_LOGIN_CONFIG_TARGET=http://localhost:8851');
  exit(2);
}

const required = ['VITE_USE_MOCK', 'VITE_API_TARGET', 'VITE_LOGIN_CONFIG_TARGET'];
for (const key of required) {
  if (!env[key]) fail(`missing env ${key} (vite would silently fall back to the REMOTE default target)`);
}
if (env.VITE_USE_MOCK !== '0') fail('VITE_USE_MOCK must be 0 (real isolated backend chain)');

const localTarget = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
for (const key of ['VITE_API_TARGET', 'VITE_LOGIN_CONFIG_TARGET']) {
  if (!localTarget.test(env[key]) && env.CP14_ALLOW_REMOTE !== '1') {
    fail(`${key}=${env[key]} is not localhost; set CP14_ALLOW_REMOTE=1 only with explicit approval`);
  }
}

const portIdx = argv.indexOf('--port');
const port = portIdx >= 0 ? argv[portIdx + 1] : '5231';
console.log(`[cp14-dev-server] guard OK: mock=off api=${env.VITE_API_TARGET} loginConfig=${env.VITE_LOGIN_CONFIG_TARGET}`);
console.log(`[cp14-dev-server] starting vite on ${port} (log: .cp14-run/vite-${port}.log)`);

// r1/F2: spawn the vite entry js DIRECTLY with the current node binary.
// The first version spawned 'npx.cmd' without a shell option, which throws
// EINVAL on Node >= 20 win32 (.cmd requires shell:true) -- the guard passed
// and then crashed, so the "guard OK" state had never actually served.
// Direct entry invocation needs no shell and leaves no orphan cmd chain:
// killing this process kills vite itself.
const viteEntry = fileURLToPath(new URL('../../node_modules/vite/bin/vite.js', import.meta.url));
const child = spawn(
  process.execPath,
  [viteEntry, '--port', port, '--strictPort'],
  { stdio: 'inherit', env: { ...env } }
);
child.on('exit', code => exit(code ?? 1));
