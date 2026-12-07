
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { openDatabase, seed } from '../server/db.mjs';
import { createAppServer } from '../server/http.mjs';

async function until(check,label){
 for(let i=0;i<120;i++){
   const value=await check();
   if(value)return value;
   await delay(75);
 }
 assert.fail(label);
}
test('desktop and mobile business portal in Chromium',async t=>{
 const chrome=process.env.STAMPY_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe';
 assert(existsSync(chrome),'set STAMPY_CHROME to the Chromium executable');
 const profile=await mkdtemp(join(tmpdir(),'stampy-business-browser-'));
 const db=await openDatabase('memory://');
 const errors=[];
 const server=createAppServer(db,{mode:'test',reportError:e=>errors.push(e.message)});
 let browser, socket;
 t.after(async()=>{
   socket?.close();
   if(browser?.exitCode===null){
     const stopped=once(browser,'exit');browser.kill();await stopped;
   }
   if(server.listening)await new Promise(resolve=>server.close(resolve));
   await db.close();
   await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:200});
 });
 await seed(db);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 const port=await until(async()=>(await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>'' )).split('\n')[0],'Chromium connection');
 const target=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(tab=>tab.type==='page');
 socket=new WebSocket(target.webSocketDebuggerUrl);
 await once(socket,'open');
 const pending=new Map();
 const exceptions=[];
 let seq=0;
 socket.addEventListener('message',e=>{
   const message=JSON.parse(e.data);
   if(message.method==='Runtime.exceptionThrown')exceptions.push(message.params.exceptionDetails.text);
   const callback=pending.get(message.id);
   if(callback){pending.delete(message.id);callback(message);}
 });
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++seq;
   pending.set(id,message=>message.error?reject(Error(message.error.message)):resolve(message.result));
   socket.send(JSON.stringify({id,method,params}));
 });
 async function evaluate(expression){
   const result=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text);
   return result.result.value;
 }
 const has=selector=>evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))');
 const waitFor=selector=>until(()=>has(selector),selector);
 const click=selector=>evaluate('document.querySelector('+JSON.stringify(selector)+').click()');
 const widthFits=()=>evaluate('document.documentElement.scrollWidth <= innerWidth + 1');
 const fill=(selector,value)=>evaluate('document.querySelector('+JSON.stringify(selector)+').value='+JSON.stringify(value));
 const open=async path=>{
   await cdp('Page.navigate',{url:origin+'/STAMPY'+path});
   await until(()=>evaluate('location.pathname === '+JSON.stringify('/STAMPY'+path.split('?')[0])+' && document.readyState === "complete"'),path);
 };
 const api=(path,body)=>evaluate('fetch('+JSON.stringify('/api/v1'+path)+',{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify('+JSON.stringify(body)+')}).then(async r=>{if(!r.ok)throw Error(await r.text());return (await r.json()).data})');
 await cdp('Runtime.enable');
 await cdp('Page.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
 await open('/business');
 await waitFor('.biz-signin');
 await api('/dev/session',{id:'active-business'});
 await open('/business');
 await waitFor('.biz-main h1');
 assert.equal(await evaluate('document.querySelector(".biz-main h1").textContent'),'사업자 대시보드');
 assert(await widthFits());
 assert(await evaluate('getComputedStyle(document.querySelector(".biz-sidebar")).position === "sticky"'));
 assert.equal(await has('.site-header'),false);
 await open('/business/brands');await waitFor('.biz-main form');
 await fill('input[name=name]','브라우저 가상 브랜드');
 await click('.biz-main form button[type=submit], .biz-main form button');
 await until(()=>evaluate('document.querySelector(".biz-main details summary")?.textContent.includes("브라우저 가상 브랜드")'),'brand saved through UI');
 await open('/business/venues');await waitFor('input[name=latitude]');
 for(const [key,value] of Object.entries({name:'브라우저 가상 매장',address:'가상 주소',region:'서울',latitude:'37.5',longitude:'127.0',hours:'11:00–18:00'}))
   await fill('input[name='+key+']',value);
 await click('.biz-main form button');
 await until(()=>evaluate('document.querySelector(".biz-main details summary")?.textContent.includes("브라우저 가상 매장")'),'venue saved through UI');
 await open('/business/campaigns/new');await waitFor('.biz-wizard');
 assert(await evaluate('document.querySelectorAll(".biz-steps button").length === 5'));
 await fill('select[name=venue_id]',await evaluate('document.querySelector("select[name=venue_id]").options[1].value'));
 await fill('input[name=title]','브라우저 체험단');
 const next='.biz-actions button.biz-primary[type=button]';
 await click(next);
 for(const [key,value] of Object.entries({offer:'테스트 음식 2인분',benefit:'테스트 제공권',menu:'테스트 메뉴'}))
   await fill('[name='+key+']',value);
 await click(next);
 for(const [i,key] of ['recruit_start','recruit_end','announce_at','experience_start','experience_end','review_due'].entries())
   await fill('input[name='+key+']','2099-01-0'+(i+1)+'T12:00');
 await click(next);
 await fill('textarea[name=mission]','제공 사실과 사진을 포함하세요.');
 await click(next);
 await waitFor('.biz-preview');
 await click('.biz-actions button[value=review]');
 await until(()=>evaluate('document.querySelector(".biz-main")?.textContent.includes("운영자에게 검토를 요청했어요.")'),'campaign submitted from the five-step wizard');
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await open('/business');
 await waitFor('.biz-menu-toggle');
 assert(await widthFits());
 assert.equal(await evaluate('getComputedStyle(document.querySelector("#biz-menu")).display'),'none');
 await click('.biz-menu-toggle');
 assert.equal(await evaluate('document.querySelector(".biz-menu-toggle").getAttribute("aria-expanded")'),'true');
 await click('#biz-menu a[href$="/business/services"]');
 await waitFor('.biz-service-grid');
 assert(await widthFits());
 await click('.biz-service-grid form button');
 await until(()=>evaluate('document.querySelector(".biz-values")?.textContent.includes("상담 필요")'),'mobile estimator');
 await open('/brands');
 await waitFor('#business-contact');
 assert(await widthFits());
 assert.equal(await evaluate('document.querySelector(".brands-hero h1").textContent'),'체험단 모집부터리뷰 관리까지');
 await open('/experiences');
 await waitFor('.p2 h1');
 assert.equal(await evaluate('document.querySelector(".p2 h1").textContent'),'체험단 모집');
 await api('/dev/session',{id:'operator'});
 await open('/admin');
 await until(()=>evaluate('document.querySelector(".p2")?.textContent.includes("사업자 운영")'),'operator console');
 await open('/business');
 await waitFor('.biz-signin');
 assert.deepEqual(errors,[]);
 assert.deepEqual(exceptions,[]);
});
