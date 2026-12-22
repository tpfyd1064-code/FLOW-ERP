import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionHandler,authenticated,authorized,createCookie,configured} from '../server/session.js';
import {erpMiddleware} from '../server/erpProxy.js';
const env={ERP_ACCESS_PASSWORD:'test-random-admin-password-000000',ERP_API_TOKEN:'test-only-fake-token-1234567890123456789',GAS_API_URL:'https://script.google.com/macros/s/fakeDeploy/exec'};
const site='https://flow-example.vercel.app';
const request=(method='POST',body={},extras={})=>({method,body,headers:{host:'flow-example.vercel.app',origin:site,'content-type':'application/json',...extras}});
function res(){return {headers:{},statusCode:0,setHeader(k,v){this.headers[k]=v},end(v){this.data=JSON.parse(v)}}}
test('session login, wrong password, missing config, logout and expiry',async()=>{
 assert.equal(configured({}),false);assert.equal(configured({...env,ERP_ACCESS_PASSWORD:'YOUR_RANDOM_ADMIN_PASSWORD'}),false);
 const h=sessionHandler(env);let r=res();await h(request('POST',{password:'wrong'}),r);assert.equal(r.statusCode,401);assert(!r.headers['Set-Cookie']);
 r=res();await h(request('POST',{password:env.ERP_ACCESS_PASSWORD}),r);assert.equal(r.statusCode,200);assert.match(r.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict/);
 const cookie=r.headers['Set-Cookie'].split(';')[0];
 assert(!JSON.stringify(r.data).includes(env.ERP_ACCESS_PASSWORD));assert(authorized(request('POST',{}, {cookie}),env));
 assert(!authorized(request('POST',{}, {cookie,origin:'https://evil.example'}),env));
 assert(!authenticated(request('POST',{}, {cookie:cookie+'x'}),env));
 const old=createCookie(env,Date.now()-9*3600*1000).split(';')[0];assert(!authenticated(request('GET',{}, {cookie:old}),env));
 assert(!authenticated(request('GET',{}, {cookie}),{...env,ERP_ACCESS_PASSWORD:'another-random-test-password-000000'}));
 r=res();await h(request('DELETE',{}, {cookie}),r);assert.match(r.headers['Set-Cookie'],/Max-Age=0/);
 r=res();await sessionHandler({})(request('POST',{password:env.ERP_ACCESS_PASSWORD}),r);assert.equal(r.statusCode,503);
});
test('hosted ERP blocks unauthorized, cross-origin, and unsupported actions before upstream',async()=>{
 let calls=0;
 const relay=erpMiddleware(env,async(url,opts)=>{calls++;assert.equal(JSON.parse(opts.body).token,env.ERP_API_TOKEN);return {ok:true,json:async()=>({success:true,data:{id:'A',token:'not-forwarded'}})}},req=>authorized(req,env));
 let r=res();await relay(request('POST',{action:'items.create',data:{id:'A'}}),r);assert.equal(r.statusCode,401);
 const cookie=createCookie(env).split(';')[0];
 r=res();await relay(request('POST',{action:'items.create'}, {cookie,origin:'https://evil.example'}),r);assert.equal(r.statusCode,401);
 r=res();await relay(request('POST',{action:'not.allowed'},{cookie}),r);assert.equal(r.statusCode,400);assert.equal(calls,0);
 r=res();await relay(request('POST',{action:'items.create',data:{id:'A'}},{cookie}),r);assert.equal(r.statusCode,200);assert.equal(r.data.data.id,'A');assert(!('token' in r.data.data));assert.equal(calls,1);
});
test('local relay still requires loopback origin',async()=>{
 const h=erpMiddleware(env,async()=>({ok:true,json:async()=>({success:true,data:[]})}));let r=res();const q=request('POST',{action:'items.list'},{host:'localhost:5173',origin:'http://localhost:5173'});q.socket={remoteAddress:'127.0.0.1'};await h(q,r);assert.equal(r.statusCode,200);
 r=res();q.socket.remoteAddress='192.0.2.1';await h(q,r);assert.equal(r.statusCode,403);
});
