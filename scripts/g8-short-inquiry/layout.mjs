import assert from 'node:assert/strict';
import { openShortFlow } from './flow-fixture.mjs';

const screens = [[1366, 768], [1024, 768], [1280, 720], [1920, 1080]];

export async function resize(page, width, height) {
  await page.cdp('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: false,
  });
  await page.waitForTimeout(180);
}

export async function measure(page) {
  return page.evaluate(() => {
    function rect(selector) {
      const box = document.querySelector(selector).getBoundingClientRect();
      return [box.left, box.top, box.right, box.bottom].map(Math.round);
    }
    const overflow = Array.from(document.querySelectorAll('body,#root,#root *')).filter(el => {
      const css = getComputedStyle(el);
      if (el.clientHeight < 5 || el.clientWidth < 50) return false;
      return (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(css.overflowY))
        || (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(css.overflowX))
        || (el.matches('button') && el.scrollWidth > el.clientWidth + 1);
    }).map(el => [el.className, el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);
    const prompt = rect('[data-experiment-prompt]');
    const lab = rect('[data-experiment-model]');
    const timer = rect('[role=timer]');
    const next = rect('[data-testid=frame-next-button]');
    const scene = rect('[data-renderer]');
    const run = rect('[data-action=run]');
    const read = rect('[data-experiment-result]');
    const reset = rect('[data-action=reset]');
    const wind = document.querySelector('[data-experiment-model="pv_sand_wind"]');
    const plus = wind && rect('[data-experiment-param="height"] [data-action=increase]');
    const minus = wind && rect('[data-experiment-param="height"] [data-action=decrease]');
    const titleOnly = document.querySelector('article header').textContent.trim()
      === document.querySelector('article header h1').textContent.trim();
    const examples = Array.from(document.querySelectorAll('[data-example]'), el => el.innerText);
    const visible = ([l,t,r,b]) => l >= 0 && r <= innerWidth && t >= 0 && b <= innerHeight && r > l && b > t;
    const clear = (a, b) => a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3];
    const aligned = !wind || ([minus, plus, reset].every(b =>
      visible(b) && Math.abs(b[1] - run[1]) <= 1 && Math.abs(b[3] - run[3]) <= 1)
      && plus[2] < run[0] && run[2] < reset[0]
      && scene[3] - scene[1] >= (lab[3] - lab[1]) * 0.65);
    const ok = titleOnly && aligned && !overflow.length && document.body.scrollHeight <= innerHeight + 1
      && document.body.scrollWidth <= innerWidth + 1
      && [lab, prompt, scene, next, timer, read, run, reset].every(visible)
      && clear(lab, next) && clear(lab, timer) && clear(prompt, timer)
      && lab[0] > prompt[2] && lab[1] === prompt[1] && lab[3] === prompt[3]
      && run[3] <= lab[3] && reset[3] <= lab[3] && scene[3] - scene[1] >= 200;
    return { ok, titleOnly, aligned, prompt, lab, timer, next, run, read, scene, examples, overflow,
      mode: document.querySelector('[data-renderer]').dataset.renderer };
  });
}

export async function checkLayouts(page, { renderer, onMeasure, sizes = screens }) {
  const results = [];
  for (const name of ['drone', 'mikania', 'pv']) {
    for (const n of [4, 5, 6]) {
      await openShortFlow(page, { order: [name], page: n, renderer });
      await page.waitForSelector('[data-phase="' + renderer + '"]', { timeout: 12000 });
      for (const [w, h] of sizes) {
        await resize(page, w, h);
        const entry = { name, n, w, h, ...await measure(page) };
        results.push(entry);
        if (onMeasure) await onMeasure(entry);
        if (n === 4) {
          assert(entry.examples.includes(name === 'drone' ? '拍照' : '开始'));
          assert(entry.examples.includes('重置'));
        }
      }
    }
  }
  assert.deepEqual(results.filter(r => !r.ok || r.mode !== renderer), []);
  return results;
}


const covers = {
  drone: { title: '无人机航拍科学探究', image: 'p00' },
  mikania: { title: '薇甘菊防治科学探究', image: '薇甘菊背景图 (2)' },
  pv: { title: '光伏治沙科学探究', image: 'pv-sand-background' },
};

// The cover, reading, design and conclusion pages share the same fixed footer.
export async function checkReadingLayouts(page, { onMeasure, sizes = screens } = {}) {
  const results = [];
  for (const name of ['drone', 'mikania', 'pv']) {
    for (const n of [1, 2, 3, 7]) {
      await openShortFlow(page, { order: [name], page: n });
      await page.waitForSelector('[data-sub-page="' + n + '"]', { timeout: 12000 });
      await page.evaluate(async cover => {
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll('article img')].map(img => img.decode()));
        if (cover) {
          const notice = document.querySelector('article');
          const area = notice.closest('section');
          const frame = area.closest('[data-nav-mode]');
          const style = getComputedStyle(area);
          const url = style.backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
          if (!url || area.clientWidth !== frame.clientWidth || area.clientHeight !== frame.clientHeight) {
            throw new Error(cover.title + '提示页没有使用整框背景图');
          }
          const file = decodeURIComponent(new URL(url).pathname.split('/').pop());
          const samePhoto = file === cover.image + '.jpg'
            || (file.startsWith(cover.image + '-') && file.endsWith('.jpg'));
          if (!samePhoto || notice.querySelector('img')) {
            throw new Error(cover.title + '提示页背景图片不匹配或重复显示');
          }
          if (notice.querySelector('h1').textContent !== cover.title || notice.querySelector('h2, h3')) {
            throw new Error(cover.title + '提示页应只展示一个任务标题');
          }
          if (getComputedStyle(notice).borderRadius !== getComputedStyle(frame).borderRadius) {
            throw new Error(cover.title + '提示页白底圆角与框架不一致');
          }
          const photo = new Image();
          photo.src = url;
          await photo.decode();
        }
      }, n === 1 ? covers[name] : null);
      for (const [w, h] of sizes) {
        await resize(page, w, h);
        const result = await page.evaluate(() => {
          const box = sel => document.querySelector(sel)?.getBoundingClientRect();
          const next = box('[data-testid=frame-next-button]');
          const timer = box('[role=timer]');
          const title = box('article header h1');
          const titleOnly = document.querySelector('article header').textContent.trim()
            === document.querySelector('article header h1').textContent.trim();
          const blocks = [...document.querySelectorAll('article textarea, article label, article input, article img, article svg')];
          const active = blocks.filter(el => {
            const b = el.getBoundingClientRect();
            return b.right > next.left && b.bottom > next.top;
          }).length;
          const overflow = [...document.querySelectorAll('body,#root,#root *')].some(el => {
            const css = getComputedStyle(el);
            return el.clientHeight > 5 && el.clientWidth > 50 &&
              ((el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(css.overflowY))
              || (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(css.overflowX)));
          });
          const covered = timer && title.right > timer.left && title.top < timer.bottom;
          return { active, overflow, titleOnly, ok: titleOnly && !active && !overflow && !covered && next.bottom <= innerHeight
            && document.body.scrollHeight <= innerHeight + 1 && document.body.scrollWidth <= innerWidth + 1 };
        });
        const row = { name, n, w, h, ...result };
        results.push(row);
        if (onMeasure) await onMeasure(row);
      }
    }
  }
  assert.deepEqual(results.filter(row => !row.ok), []);
  return results;
}
