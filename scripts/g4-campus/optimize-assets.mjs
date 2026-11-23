// 生成 校园寻踪优化素材：按显示尺寸×1.5 缩放并转 WebP（q72），源 PNG 保持不动。
// 源素材更新后重跑：node scripts/g4-campus/optimize-assets.mjs
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('src/submodules/g4-experiment/dev');
const outRoot = path.join(root, 'assets-web');

// 相对 src/submodules/g4-experiment/dev 的源 → [输出子目录, 最大边长]
const SOURCES = [
  ['scene02/assets/backgrounds/campus-gate.png', ['backgrounds', 1720]],
  ['scene02/assets/avatars/captain-avatar.png', ['avatars', 192]],
  ['scene02/assets/avatars/xiaoming-avatar.png', ['avatars', 192]],
  ['scene02/assets/avatars/xiaoli-avatar.png', ['avatars', 192]],
  ['scene02/assets/characters/captain-neutral.png', ['characters', 880]],
  ['scene02/assets/characters/captain-responding.png', ['characters', 880]],
  ['scene02/assets/characters/xiaoming-neutral.png', ['characters', 880]],
  ['scene02/assets/characters/xiaoming-speaking.png', ['characters', 880]],
  ['scene02/assets/characters/xiaoli-neutral.png', ['characters', 880]],
  ['scene02/assets/characters/xiaoli-speaking.png', ['characters', 880]],
  ['scene02/assets/cover/xiaoming-cover.png', ['cover', 880]],
  ['scene02/assets/cover/captain-cover.png', ['cover', 880]],
  ['scene02/assets/cover/xiaoli-cover.png', ['cover', 880]],
  ['scene03/assets/icons/clue-magnifier.png', ['icons', 160]],
  ['scene03/assets/icons/route-clipboard.png', ['icons', 160]],
  ['scene03/assets/icons/hint-lightbulb.png', ['icons', 160]],
  ['scene05/assets/characters/captain-thinking.png', ['characters', 880]],
  // 场景1：队长双手持空白任务卡与问号思考气泡。
  ['scene01/assets/characters/captain-two-cards.png', ['characters', 1120]],
  ['scene01/assets/decorations/thought-question.png', ['decorations', 460]],
  ['scene05/assets/icons/clue-folder.png', ['icons', 160]],
  // 与 scene03 的灯泡同内容，输出同名文件共享一份。
  ['scene05/assets/icons/hint-lightbulb.png', ['icons', 160]],
];

async function main() {
  const totalBefore = [];
  for (const [source, [dir, maxEdge]] of SOURCES) {
    const input = path.join(root, source);
    const outDir = path.join(outRoot, dir);
    await mkdir(outDir, { recursive: true });
    const output = path.join(outDir, `${path.basename(source, '.png')}.webp`);
    const before = (await readdir(path.dirname(input))).includes(path.basename(input));
    if (!before) throw new Error(`missing source: ${source}`);
    const info = await sharp(input)
      .resize({ width: maxEdge, height: maxEdge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 70, alphaQuality: 80, effort: 5 })
      .toFile(output);
    totalBefore.push({ source, kb: Math.round(info.size / 1024) });
    console.log(`${source} -> ${path.relative(root, output)} (${Math.round(info.size / 1024)} KB, ${info.width}x${info.height})`);
  }
  const sum = totalBefore.reduce((acc, item) => acc + item.kb, 0);
  console.log(`\n${totalBefore.length} files -> ${sum} KB total`);
}

main();
