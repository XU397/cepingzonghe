import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const [referenceRoot, actualRoot, outputRoot, coverReferenceRoot] = process.argv.slice(2);
if (!referenceRoot || !actualRoot || !outputRoot) {
  throw new Error('Usage: node compose-comparisons.mjs <scene02ReferenceRoot> <actualRoot> <outputRoot> [coverReferenceRoot]');
}
await fs.mkdir(outputRoot, { recursive: true });

async function labeled(input, label, width) {
  const image = await sharp(input).resize({ width, fit: 'fill' }).png().toBuffer();
  const metadata = await sharp(image).metadata();
  const header = Buffer.from(`<svg width="${width}" height="42"><rect width="100%" height="42" fill="#173f36"/><text x="18" y="29" fill="#fffef4" font-family="Arial, sans-serif" font-size="21" font-weight="700">${label}</text></svg>`);
  return sharp({
    create: { width, height: metadata.height + 42, channels: 3, background: '#fffef4' },
  }).composite([
    { input: header, left: 0, top: 0 },
    { input: image, left: 0, top: 42 },
  ]).png().toBuffer();
}

const comparisons = [
  ['01-campus-story-original.png', 'actual-00-cover-1672.png', 'compare-00-cover.png', '00 COVER', coverReferenceRoot],
  ['01-conversation.png', 'actual-01-dialogue-1672.png', 'compare-01-dialogue.png', '01 DIALOGUE'],
  ['02-materials-open.png', 'actual-02-materials-1672.png', 'compare-02-materials.png', '02 MATERIALS'],
  ['03-response-selected.png', 'actual-03-response-selected-1672.png', 'compare-03-response.png', '03 RESPONSE'],
];
for (const [reference, actual, output, label, referenceDir] of comparisons) {
  const left = await labeled(path.join(referenceDir ?? referenceRoot, reference), `${label} - REFERENCE`, 1672);
  const right = await labeled(path.join(actualRoot, actual), `${label} - ACTUAL`, 1672);
  const metadata = await sharp(left).metadata();
  await sharp({
    create: { width: 3360, height: metadata.height, channels: 3, background: '#dfe9e2' },
  }).composite([
    { input: left, left: 0, top: 0 },
    { input: right, left: 1688, top: 0 },
  ]).png().toFile(path.join(outputRoot, output));
}

const states = ['00-cover.png', '01-dialogue.png', '02-materials.png', '03-response-selected.png'];
const stateLabels = ['COVER', 'DIALOGUE', 'MATERIALS', 'RESPONSE'];
for (const size of ['1672x941', '1440x900', '1366x768', '1280x800']) {
  const panels = [];
  for (let index = 0; index < states.length; index += 1) {
    panels.push(await labeled(
      path.join(actualRoot, size, states[index]),
      `${size} - ${stateLabels[index]}`,
      560,
    ));
  }
  const height = (await sharp(panels[0]).metadata()).height;
  await sharp({
    create: { width: 2300, height, channels: 3, background: '#dfe9e2' },
  }).composite(panels.map((input, index) => ({ input, left: index * 580, top: 0 })))
    .png()
    .toFile(path.join(outputRoot, `${size}-contact.png`));
}

console.log(`Comparison images written to ${outputRoot}`);
