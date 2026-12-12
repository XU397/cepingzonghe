// node docs/g7-bun-ui-prototype/src/build.mjs
import { build } from 'esbuild';
import { dirname, resolve, join } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const base = dirname(fileURLToPath(import.meta.url));
const src = resolve(base, '../../../src');
const result = await build({
  entryPoints: [join(base, 'preview.jsx')],
  bundle: true,
  jsx: 'automatic',
  format: 'iife',
  write: false,
  outdir: base,
  charset: 'utf8',
  target: 'es2020',
  minify: true,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
  alias: {
    '@': src,
    '@shared': join(src, 'shared'),
    '@bun': join(src, 'submodules/g7-experiment'),
  },
  loader: {
    '.png': 'dataurl',
    '.jpg': 'dataurl',
    '.jpeg': 'dataurl',
    '.svg': 'dataurl',
    '.module.css': 'local-css',
  },
  plugins: [
    {
      name: 'preview-only',
      setup(b) {
        // 直接渲染正式外框和用户栏，只替换数据服务。原型不读取帐号、会话或考试记录。
        b.onResolve(
          {
            filter:
              /\/(context\/AppContext(\.jsx)?|services\/loginPageConfig|storage\/storageKeys\.js|submission\/usePageSubmission\.js|services\/dataLogger\.js|timers\/useTimer\.js)$/,
          },
          args => ({
            path: join(
              base,
              args.path.includes('storageKeys') ? 'offlineStorage.js' : 'offlineServices.jsx'
            ),
          })
        );
        b.onResolve({ filter: /\/(context\/G7BunContext|trace\/useTracePageStart)$/ }, () => ({
          path: join(base, 'previewContext.jsx'),
        }));
      },
    },
  ],
});
const css = result.outputFiles.find(f => f.path.endsWith('.css')).text;
const js = result.outputFiles
  .find(f => f.path.endsWith('.js'))
  .text.replace(/<\/script/gi, '<\\/script');
const license = await readFile(
  join(dirname(createRequire(import.meta.url).resolve('three')), '../LICENSE'),
  'utf8'
);
const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline';">
<title>蒸馒头 · 科学探究 | 全流程交互原型</title>
<!-- Three.js ${license} -->
<style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
await writeFile(join(base, '../index.html'), html);
console.log('全流程离线原型', Math.round(Buffer.byteLength(html) / 1024), 'KB');
