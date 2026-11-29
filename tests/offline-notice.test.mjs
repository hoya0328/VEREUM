import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

async function worker({offline=false}={}) {
  const handlers=new Map(),added=[],deleted=[];
  const origin='http://127.0.0.1:4173';
  const self={location:{origin},addEventListener:(name,handler)=>handlers.set(name,handler),skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  class BrowserRequest extends Request {constructor(path,init){super(new URL(path,origin),init);}}
  const caches={open:async()=>({addAll:async requests=>added.push(...requests.map(r=>new URL(r.url).pathname))}),keys:async()=>['another-app','vereum-offline-old'],delete:async name=>deleted.push(name),match:async()=>new Response('public offline notice')};
  const fetch=async()=>{if(offline)throw new TypeError('offline');return new Response('network response',{status:404});};
  vm.runInNewContext(await readFile('public/service-worker.js','utf8'),{self,caches,fetch,URL,Request:BrowserRequest,Response});
  const life=async name=>{let promise;handlers.get(name)({waitUntil:value=>promise=value});await promise;};
  const request=async(path,{method='GET',mode='cors'}={})=>{
    let response;
    handlers.get('fetch')({request:{url:origin+path,method,mode},respondWith:promise=>response=promise});
    return response===undefined?null:await response;
  };
  return {life,request,added,deleted};
}
test('오프라인 캐시는 공공 안내4파일만 보관하며 API/정답/사용자기록을 가로채지 않는다',async()=>{
  const w=await worker();await w.life('install');
  assert.deepEqual(w.added,['/offline.html','/offline.css','/offline.js','/assets/illustrated/app-icon-192.png']);
  for(const path of ['/api/export','/api/explore/state','/api/explore/cards/v1-harbor-a/journal','/api/records/key']) {
    assert.equal(await w.request(path,{mode:'navigate'}),null,path);
    assert.equal(await w.request(path,{method:'POST'}),null,path);
  }
  assert.equal(await w.request('/app.js'),null,'normal app modules never use cached shell');
});
test('연결 실패 때만 공공 안내로 대체하며 서버의404는 숨기지 않는다',async()=>{
  const live=await worker();const response=await live.request('/#home',{mode:'navigate'});
  assert.equal(response.status,404);assert.equal(await response.text(),'network response');
  const offline=await worker({offline:true});
  assert.equal(await(await offline.request('/',{mode:'navigate'})).text(),'public offline notice');
});
test('업데이트는 VEREUM 안내 캐시만 정리하고 다른 앱 캐시는 보존한다',async()=>{
  const w=await worker();await w.life('activate');assert.deepEqual(w.deleted,['vereum-offline-old']);
});
