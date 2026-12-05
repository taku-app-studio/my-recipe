import { createWorker, OEM, type Worker } from 'tesseract.js'
import { asset } from './model'

export async function processImage(source: File | string, max = 1600, rotation = 0, crop?: [number,number,number,number]) {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const [left,top,right,bottom] = crop ?? [0,0,0,0]
    const width = img.naturalWidth * (100-left-right)/100
    const height = img.naturalHeight * (100-top-bottom)/100
    if (width < 1 || height < 1) throw new Error('切り抜く範囲を広げてください。')
    const scale = Math.min(1,max/Math.max(width,height))
    const w = Math.max(1,Math.round(width*scale)), h = Math.max(1,Math.round(height*scale))
    const canvas = document.createElement('canvas')
    canvas.width = rotation % 180 ? h : w
    canvas.height = rotation % 180 ? w : h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('画像を処理できませんでした。')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.translate(canvas.width/2,canvas.height/2)
    ctx.rotate(rotation*Math.PI/180)
    ctx.drawImage(img,img.naturalWidth*left/100,img.naturalHeight*top/100,width,height,-w/2,-h/2,w,h)
    return canvas.toDataURL('image/jpeg',max > 1600 ? 0.92 : 0.84)
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url)
  }
}
export async function recognize(images: string[], onProgress: (index: number, status: string, fraction: number) => void, onPage: (value: string) => void) {
  let index = 0
  let startupTimer = 0
  let abandoned = false
  let startupError: (error: unknown) => void = () => {}
  const startup = new Promise<Worker>((_,reject)=>{
    startupError = reject
    startupTimer = window.setTimeout(()=>reject(new Error('OCRの準備がタイムアウトしました。')),45_000)
  })
  const pending = createWorker('jpn',OEM.LSTM_ONLY,{
    workerBlobURL:false,workerPath:asset('ocr/worker.min.js'),
    corePath:asset('ocr/tesseract-core-lstm.wasm.js'),langPath:asset('ocr/'),
    logger:report=>onProgress(index,report.status,report.progress),
    errorHandler:error=>startupError(error)
  }).then(worker=>{
    if(abandoned)void worker.terminate()
    return worker
  })
  const worker = await Promise.race([pending,startup]).catch(error=>{
    abandoned=true
    throw error
  }).finally(()=>window.clearTimeout(startupTimer))
  try {
    for (const image of images) {
      const page = await processImage(image,1850)
      const result = await worker.recognize(page)
      onPage(result.data.text)
      index++
    }
  } finally { await worker.terminate() }
}
export async function copyText(text: string) {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return }
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  document.body.append(area)
  area.select()
  const ok = document.execCommand('copy')
  area.remove()
  if (!ok) throw new Error('コピーできませんでした。')
}
