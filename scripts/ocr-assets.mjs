import { copyFile, mkdir } from 'node:fs/promises'
const target = new URL('../public/ocr/',import.meta.url)
await mkdir(target,{recursive:true})
const files = {
  'worker.min.js':'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js':'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-lstm.wasm':'tesseract.js-core/tesseract-core-lstm.wasm',
  'jpn.traineddata.gz':'@tesseract.js-data/jpn/4.0.0_best_int/jpn.traineddata.gz',
  'LICENSE-tesseract.txt':'tesseract.js-core/LICENSE'
}
await Promise.all(Object.entries(files).map(([name,source]) =>
  copyFile(new URL('../node_modules/'+source,import.meta.url),new URL(name,target))))
