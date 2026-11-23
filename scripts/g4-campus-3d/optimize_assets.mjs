import { spawn } from 'node:child_process';
import { readFile, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import validator from 'gltf-validator';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const defaultAsset = resolve(projectRoot, 'src/submodules/g4-campus-experiment/scenes/campus/assets/campus-kit.glb');
const input = resolve(process.argv[2] ?? defaultAsset);
const output = resolve(process.argv[3] ?? input);
const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.resolve('@gltf-transform/cli')));
const temporaryBase = joinTemporary(dirname(output), basename(output, '.glb'), process.pid);
const deduped = `${temporaryBase}.dedup.glb`;
const optimized = `${temporaryBase}.optimized.glb`;

function joinTemporary(directory, name, id) {
  return resolve(directory, `.${name}-${id}`);
}

async function runCli(args) {
  await new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [cli, ...args], { stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', code => {
      if (code === 0) resolvePromise();
      else reject(new Error(`gltf-transform exited with code ${code}`));
    });
  });
}

try {
  await runCli(['dedup', input, deduped]);
  await runCli(['meshopt', deduped, optimized, '--level', 'high']);
  const report = await validator.validateBytes(new Uint8Array(await readFile(optimized)), {
    uri: basename(output),
  });
  if (report.issues.numErrors || report.issues.numWarnings) {
    throw new Error(`Optimized GLB validation failed: ${report.issues.numErrors} errors, ${report.issues.numWarnings} warnings`);
  }
  const before = (await stat(input)).size;
  await rename(optimized, output);
  const after = (await stat(output)).size;
  console.log(`Optimized ${basename(output)}: ${before} → ${after} bytes (${((1 - after / before) * 100).toFixed(1)}% smaller)`);
} finally {
  await Promise.all([
    rm(deduped, { force: true }),
    rm(optimized, { force: true }),
  ]);
}
