// node docs/banana-honey-lab-prototype/src/build.mjs
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = dirname(fileURLToPath(import.meta.url));
const root = resolve(base, '../../../src/submodules');
const require = createRequire(import.meta.url);
const read = file => readFile(resolve(base, file), 'utf8');
const css = await read('lab.css');
const licence = await read(resolve(dirname(require.resolve('three')), '../LICENSE'));

// 在构建时执行原模型的 compute。隔离视图和测评服务，网页仅携带各档观测值和原题。
async function dataset(folder, name, decl) {
  const dir = resolve(root, folder);
  const result = await build({
    stdin: {
      contents:
        "import model from './models/" +
        name +
        ".tsx';import {" +
        decl +
        " as task} from './declaration.ts';export {model,task}",
      resolveDir: dir,
    },
    format: 'cjs',
    platform: 'node',
    write: false,
    bundle: true,
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime'],
    plugins: [
      {
        name: 'without-production-views',
        setup(b) {
          b.onResolve({ filter: /\.module\.css$|3DResult$/ }, () => ({
            path: 'view',
            namespace: 'skip-view',
          }));
          b.onLoad({ filter: /.*/, namespace: 'skip-view' }, () => ({
            contents: 'export default null',
          }));
        },
      },
    ],
  });
  const out = {};
  new Function('module', 'require', result.outputFiles[0].text)(out, require);
  const { model, task } = out.exports;
  const { domain, paramName, initialValue } = model.params[0];
  const settings = [];
  const rows = {};
  for (let n = domain.min; n <= domain.max; n += domain.step) {
    settings.push(n);
    const v = model.compute({ [paramName]: n });
    rows[n] =
      v.results ||
      v.fall_times.map((seconds, i) => ({ water: v.water_content_options[i], seconds }));
  }
  const questions = task.pages
    .filter(p => /^page_\d+_experiment_question_/.test(p.pageId))
    .map(p => {
      const q = p.instances.find(it => it.options?.length);
      return {
        body: q.questionText.replace(/^问题\d+：/, ''),
        choices: q.options.map(o => o.label),
      };
    });
  if (questions.length !== 3 || settings[0] !== initialValue)
    throw Error('请核对实验页和初始参数 ' + folder);
  return { settings, rows, questions, initialValue };
}
// 可选参数仅生成指定的实验原型。
const target = process.argv[2];
if (target && !['banana', 'honey'].includes(target)) throw new Error('可选原型为 banana 或 honey');
for (const banana of [true, false]) {
  if (target && target !== (banana ? 'banana' : 'honey')) continue;
  const data = banana
    ? await dataset(
        'g8-banana-browning-experiment',
        'bananaBrowningModel',
        'G8_BANANA_TASK_DECLARATION'
      )
    : await dataset(
        'g7-honey-viscosity-experiment',
        'honeyViscosityModel',
        'G7_HONEY_TASK_DECLARATION'
      );
  const file = banana ? 'banana' : 'honey';
  const title = banana ? '香蕉变黑实验' : '蜂蜜黏度实验';
  const app = await build({
    entryPoints: [resolve(base, 'lab.jsx')],
    format: 'iife',
    bundle: true,
    write: false,
    minify: true,
    jsx: 'automatic',
    charset: 'utf8',
    target: 'es2020',
    legalComments: 'inline',
    define: {
      'process.env.NODE_ENV': '"production"',
      LAB_DATA: JSON.stringify(data),
      BANANA: String(banana),
    },
  });
  const script = app.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html =
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    title +
    ' · 交互原型</title><!-- Three.js\n' +
    licence +
    '--><style>' +
    css +
    '</style></head><body><div id="root"></div><script>' +
    script +
    '</script></body></html>';
  await writeFile(resolve(base, '../' + file + '.html'), html);
  console.log(
    file,
    data.settings,
    data.questions.length,
    '题',
    Math.round(Buffer.byteLength(html) / 1024),
    'KB'
  );
}
