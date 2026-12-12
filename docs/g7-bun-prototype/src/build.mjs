// 将两种观察原型打成可离线双击的 HTML。运行 node docs/g7-bun-prototype/src/build.mjs
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
const base = dirname(fileURLToPath(import.meta.url))
const read = name => readFile(join(base, name), 'utf8')
const model = await read('../../../src/submodules/g7-experiment/models/bunFermentationModel.tsx')
const temps = JSON.parse(model.match(/export const TEMPERATURES = (\[[^\]]+\])/)[1])
const rows = Array.from(model.matchAll(/^\s*(\d+):\s*\{([^}]+)\}/gm), ([,hour,values]) => {
  const line = Object.fromEntries([...values.matchAll(/(\d+):\s*(\d+)/g)].map(m=>[m[1], Number(m[2])]))
  return [Number(hour), temps.map(t=>line[t])]
})
if(rows.length !== 9 || rows.some(([h,row],i)=>h!==i || row.some(v=>!Number.isFinite(v)))) throw Error('请核对发酵数据')
const table = Object.fromEntries(rows)
const license = await readFile(join(dirname(createRequire(import.meta.url).resolve('three')), '../LICENSE'),'utf8')
const readCSS=await read('experiment.css')
for (const dimension of ['2D','3D']) {
  const code = await build({
    entryPoints:[join(base,'experiment.js')], bundle:true, write:false, format:'iife', minify:dimension==='3D',
    target:'es2019', define:{HAS_3D:String(dimension==='3D'), VOLUMES:JSON.stringify(table),TEMPS:JSON.stringify(temps)},
    legalComments:'inline', charset:'utf8',
  })
  const script = code.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
  const page = (await read('frame.html')).replace('DIMENSION',dimension)
    .replace('/*STYLE*/',()=>readCSS).replace('/*RUNTIME*/',()=>script).replace('<!--LICENSE-->',()=>dimension==='3D'?'<!-- Three.js\n'+license+'-->':'')
  await writeFile(join(base,'..',dimension+'.html'),page)
  console.log(dimension, Math.round(Buffer.byteLength(page)/1024),'KB')
}
