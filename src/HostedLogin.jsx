import {useState} from 'react';
export default function HostedLogin({onSuccess,onDemo}){
 const [password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){
  e.preventDefault();setBusy(true);setError('');
  try{const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});const v=await r.json();if(!r.ok||!v.success)throw Error(v.message||'로그인 실패');setPassword('');onSuccess();}
  catch(e){setError(e.message||'서버에 연결할 수 없습니다.')}finally{setBusy(false);}
 }
 return <div className="host-login"><section className="card host-login-card"><div className="host-brand"><div className="logo">F</div><div>FLOW ERP<small>INVENTORY MANAGEMENT</small></div></div><h1>실제 업무 로그인</h1><p className="sub">사업장 관리자만 Google Sheets에 연결할 수 있습니다. 실습 모드는 로그인 없이 이용할 수 있습니다.</p><form onSubmit={submit}><label className="field"><span>관리자 비밀번호</span><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required maxLength={512} autoFocus/></label>{error&&<p className="err" role="alert">{error}</p>}<button className="btn primary host-login-submit" disabled={busy||!password}>{busy?'로그인 중…':'로그인'}</button></form><button className="btn host-login-submit" onClick={onDemo}>사용 안내 · 가상 실습</button></section></div>
}
