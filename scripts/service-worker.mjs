import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const root = new URL('../dist/',import.meta.url)
const files = (await readdir(root,{recursive:true,withFileTypes:true})).filter(entry => entry.isFile())
  .map(entry => entry.parentPath.slice(root.pathname.length) + (entry.parentPath.endsWith('/') ? '' : '/') + entry.name)
  .map(path => path.replace(/^\//,'')).filter(path => !path.startsWith('ocr/') && path !== 'sw.js').sort()
const hash = createHash('sha256')
for (const file of files) hash.update(await readFile(new URL(file,root)))
// Hash OCR files too so a changed engine never mixes with a previously cached engine.
for (const file of (await readdir(new URL('ocr/',root))).sort()) hash.update(await readFile(new URL('ocr/'+file,root)))
const cache = 'my-recipe-' + hash.digest('hex').slice(0,16)
const script = `const CACHE = ${JSON.stringify(cache)}
const SHELL = ${JSON.stringify(files)}
const scope = self.registration.scope
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.map(path => new URL(path,scope)))))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('my-recipe-') && key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(new URL('index.html',scope))).then(response => response || fetch(request)))
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const saved = await cache.match(request,{ignoreSearch:true,ignoreVary:true})
    if (saved) return saved
    const response = await fetch(request)
    if (response.ok && request.url.startsWith(new URL('ocr/',scope).href)) {
      try { await cache.put(request,response.clone()) } catch {}
    }
    return response
  })())
})
`
await writeFile(new URL('sw.js',root),script)
