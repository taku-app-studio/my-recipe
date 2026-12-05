import { expect, test } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'

test('サブディレクトリでPWAを更新しても登録データと下書きを維持する',async({page,context})=>{
  const servedDirectory=resolve('dist')
  let revision=1
  const types:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'}
  const server=createServer(async(request,response)=>{
    const path=(request.url??'').split('?')[0]
    const file=path==='/my-recipe/'?'index.html':path.slice('/my-recipe/'.length)
    if(!path.startsWith('/my-recipe/')||file.includes('..')){response.writeHead(404).end();return}
    try {
      const value=await readFile(resolve(servedDirectory,file))
      const output=file==='sw.js'?value.toString().replace(/my-recipe-[a-f0-9]{16}/g,cache=>cache+'-revision-'+revision):value
      response.writeHead(200,{'Content-Type':types[extname(basename(file))]??'application/octet-stream','Cache-Control':'no-store'})
      response.end(output)
    }catch{response.writeHead(404).end()}
  })
  const port=await new Promise<number>(resolve=>server.listen(0,'127.0.0.1',()=>{
    const address=server.address()
    if(address&&typeof address==='object')resolve(address.port)
  }))
  const url='http://127.0.0.1:'+port+'/my-recipe/'
  try {
    await page.goto(url)
    const nav=page.getByRole('navigation')
    await nav.getByRole('button',{name:'登録',exact:true}).click()
    await page.getByRole('button',{name:/手動入力/}).click()
    await page.getByLabel('料理名（必須）').fill('保存したレシピ')
    await page.getByRole('button',{name:'保存',exact:true}).click()
    await expect(page.getByRole('heading',{name:'保存したレシピ'})).toBeVisible()
    await nav.getByRole('button',{name:'登録',exact:true}).click()
    await page.getByRole('button',{name:/手動入力/}).click()
    await page.getByLabel('料理名（必須）').fill('更新前の下書き')
    const scope=await page.evaluate(async()=> (await navigator.serviceWorker.ready).scope)
    expect(scope).toBe(url)
    await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
    revision=2
    await page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update()})
    await expect.poll(()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true)
    await page.goto('about:blank')
    await page.goto(url)
    await expect.poll(()=>page.evaluate(async()=> (await caches.keys()).filter(key=>key.endsWith('revision-2')).length)).toBe(1)
    await expect.poll(()=>page.evaluate(async()=> (await caches.keys()).filter(key=>key.endsWith('revision-1')).length)).toBe(0)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('button',{name:'保存したレシピを開く'})).toBeVisible()
    await nav.getByRole('button',{name:'登録',exact:true}).click()
    await page.getByRole('button',{name:/手動入力/}).click()
    await expect(page.getByLabel('料理名（必須）')).toHaveValue('更新前の下書き')
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
