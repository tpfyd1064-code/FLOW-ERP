import {useState, useEffect, useRef} from 'react';
import {industries,today,uid,LocalRepository,movement,receive,produce,validateItem} from './store';
import {readRows,mapRows,downloadCSV,columns} from './import';
import './App.css';
import ReportsPanel from './ReportsPanel';
import HostedLogin from './HostedLogin';
import TrainingPanel from './TrainingPanel';
import {lessons,completedActions,visibleUnits,unitDone,firstAction,nextAction,progress} from './training';
import GuidedTour from './GuidedTour';
import {guideSteps} from './guide';
import {CatalogSearch,ImportPanel,SettingsPanel} from './LiveTools';
import {getSettings,saveSettings,checkPartner} from './api';
import {inventorySnapshot,createItem,updateItem,deleteItem,createMovement,createPartner,updatePartner,deletePartner,createOrder,receiveOrder,cancelOrder,createBom,updateBom,deleteBom,createProduction,archiveItem,restoreItem,archiveBom,restoreBom,reviseBom} from './api';

const ICONS={archive:'M3 4h18v5H3z M5 9v12h14V9 M10 13h4',training:'M3 5l9-3 9 3v14l-9 3-9-3z M12 2v20',reports:'M4 3h16v18H4z M7 16v-3 M12 16V8 M17 16v-5',dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',items:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',moves:'M3 7h17l-4-4m4 4-4 4 M21 17H4l4-4m-4 4 4 4',orders:'M2 3h3l3 12h12l2-9H6 M10 20a1 1 0 1 0-2 0a1 1 0 1 0 2 0 M20 20a1 1 0 1 0-2 0a1 1 0 1 0 2 0',partners:'M9 11a3 3 0 100-6 3 3 0 000 6 M3 20v-2a6 6 0 0112 0v2 M16 5a3 3 0 010 6m1 3a5 5 0 014 5',bom:'M12 3v6 M5 21v-6h14v6 M12 9v6 M5 15V9h14v6 M9 1h6v5H9z M2 18h6v5H2z M16 18h6v5h-6z',import:'M7 3h8l4 4v14H5V3z M14 3v5h5 M12 17v-6m-3 3 3 3 3-3',settings:'M12 9a3 3 0 100 6 3 3 0 000-6 M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',alert:'M12 3l10 18H2z M12 9v5m0 3h.01',money:'M3 5h18v14H3z M7 9l2 6 3-6 3 6 2-6M6 12h12',plus:'M12 5v14M5 12h14',menu:'M4 6h16M4 12h16M4 18h16',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'};
const repo=new LocalRepository();
const fmt=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:6}), money=n=>'₩'+fmt(n);
const names={archive:'보관함',training:'사용 안내',reports:'재고 보고서',dashboard:'대시보드',items:'품목 관리',moves:'입출고 관리',orders:'발주 관리',partners:'거래처 관리',bom:'BOM 생산관리',import:'엑셀 가져오기',settings:'환경 설정'};
const cats=['상품','완제품','원재료','부자재','소모품','기타'];
function Icon({name}){return <span className="icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]||ICONS.items}/></svg></span>}
function Button({children,onClick,primary=false,danger=false,type='button',...props}){return <button type={type} className={'btn '+(primary?'primary ':'')+(danger?'danger':'')} onClick={onClick} {...props}>{children}</button>}
function Link({children,onClick,...props}){return <button type="button" className="link" onClick={onClick} {...props}>{children}</button>}
function Tag({children,color=''}){return <span className={'pill '+color}>{children}</span>}
function StockStatus({p}){return p.stock===0?<Tag color="red">품절</Tag>:p.stock<p.min?<Tag color="orange">재고 부족</Tag>:<Tag color="green">정상</Tag>}
function PageHead({title,sub,children}){return <div className="page-head"><div><h1>{title}</h1><p className="sub">{sub}</p></div><div className="actions">{children}</div></div>}
function Table({headers,rows}){const [page,setPage]=useState(0);const size=25,last=Math.max(0,Math.ceil(rows.length/size)-1),current=Math.min(page,last);return <><div className="table-wrap"><table className="table"><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.slice(current*size,(current+1)*size).map((row,i)=><tr key={current*size+i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>):<tr><td colSpan={headers.length} className="empty">표시할 데이터가 없습니다.</td></tr>}</tbody></table></div>{rows.length>size&&<div className="report-pagination"><span>총 {fmt(rows.length)}건</span><button className="btn" disabled={current===0} onClick={()=>setPage(current-1)}>이전</button><span>{current+1} / {last+1}</span><button className="btn" disabled={current===last} onClick={()=>setPage(current+1)}>다음</button></div>}</>}
function ArchivePanel({items,boms,onItemRestore,onBomRestore,tab='items',onTab,onItems,onBoms}){
 const [query,setQuery]=useState('');
 const storedItems=items.filter(x=>x.archivedAt),storedBoms=boms.filter(x=>x.archivedAt);
 const name=id=>items.find(x=>x.id===id)?.name||id;
 const matches=(...v)=>v.some(x=>String(x??'').toLowerCase().includes(query.toLowerCase()));
 const list=tab==='boms'?storedBoms.filter(b=>matches(b.id,b.product,name(b.product))):storedItems.filter(p=>matches(p.id,p.name,p.location,p.category));
 return <><div className="notice archive-note"><Icon name="archive"/> 보관한 품목과 BOM은 신규 업무에서 제외되지만 재고·거래·생산 이력은 유지됩니다. 복원하면 다시 사용할 수 있습니다.</div><section className="card"><div className="archive-tabs" role="group" aria-label="보관 유형"><button className={'tab '+(tab==='items'?'active':'')} aria-pressed={tab==='items'} onClick={()=>{onTab('items');setQuery('')}}>보관 품목 <Tag>{storedItems.length}</Tag></button><button className={'tab '+(tab==='boms'?'active':'')} aria-pressed={tab==='boms'} onClick={()=>{onTab('boms');setQuery('')}}>보관 BOM <Tag>{storedBoms.length}</Tag></button></div><div className="filter"><input aria-label="보관함 검색" placeholder={tab==='items'?'품목명, 코드, 위치 검색':'BOM 코드, 완제품명 검색'} value={query} onChange={e=>setQuery(e.target.value)}/>{tab==='items'?<Button onClick={onItems}>품목 관리</Button>:onBoms&&<Button onClick={onBoms}>BOM 생산관리</Button>}</div>{tab==='items'?<Table key="archive-items" headers={['품목코드','품목명','분류','현재 재고','보관 위치','보관일','관리']} rows={list.map(p=>[p.id,<strong>{p.name}</strong>,p.category,fmt(p.stock)+' '+p.unit,p.location||'—',p.archivedAt,<Button data-tour="restore" onClick={()=>onItemRestore(p)}>복원</Button>])}/>:<Table key="archive-boms" headers={['BOM 코드','완제품','소요 자재','보관일','관리']} rows={list.map(b=>[b.id,name(b.product),b.parts.map(p=><div key={p.item}>{name(p.item)} · {fmt(p.qty)}</div>),b.archivedAt,<Button onClick={()=>onBomRestore(b)}>복원</Button>])}/>}<div className="table-foot">검색 결과 {list.length}건</div></section></>;
}
function hasItemHistory(data,p){return p.stock!==0||data.moves.some(m=>m.item===p.id)||data.orders.some(o=>o.item===p.id)||data.boms.some(b=>b.product===p.id||b.parts.some(z=>z.item===p.id))||data.production.some(z=>z.product===p.id)}
function CardHead({title,children}){return <div className="card-head"><h2>{title}</h2>{children}</div>}
function SelectField({label,name,options,value='',required=false,onChange}){return <label className="field"><span>{label}</span><select name={name} defaultValue={value} required={required} onChange={onChange}>{options.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
function Field({label,name,value='',type='text',...props}){return <label className="field"><span>{label}</span><input name={name} defaultValue={value} type={type} {...props}/></label>}
function Modal({model,close}){
  const ref=useRef(null), pending=useRef(false);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[confirming,setConfirming]=useState(false);
  useEffect(()=>{ref.current?.showModal()},[]);
  function cancel(e){if(pending.current){e?.preventDefault();return}close()}
  async function submit(e){
    e.preventDefault();
    if(pending.current)return;
    if(model.confirm && !confirming){setConfirming(true);return;}
    pending.current=true;setBusy(true);setError('');
    const fd=new FormData(e.currentTarget);
    try{await model.save(Object.fromEntries(fd),fd);close()}
    catch(err){setError(err.message)}
    finally{pending.current=false;setBusy(false)}
  }
  return <dialog ref={ref} onCancel={cancel}><form onSubmit={submit} onChange={()=>{if(confirming)setConfirming(false)}}><div className="modal-head"><h2>{model.title}</h2><button className="close" aria-label="닫기" type="button" onClick={cancel} disabled={busy}>×</button></div><div className="modal-body">{model.body}{confirming&&<div className="confirm-warning" role="alert">{model.confirm}</div>}<div className="err" role="alert">{error}</div></div><div className="modal-actions"><Button onClick={cancel} disabled={busy}>취소</Button><Button data-tour="modal-submit" type="submit" primary danger={/삭제|초기화/.test(model.title)&&!/보관/.test(model.title)} disabled={busy}>{busy?'저장 중…':confirming?'확인 · 실행':model.label||'저장'}</Button></div></form></dialog>
}
function BomParts({items,parts}){const [rows,setRows]=useState(parts.length?parts.map(p=>({...p,key:uid()})):[{item:items[0]?.id||'',qty:1,key:uid()}]);return <><div id="parts">{rows.map((p,i)=><div className="bomrow" key={p.key}><select name="part" aria-label="원재료" value={p.item} onChange={e=>setRows(old=>old.map((x,j)=>j===i?{...x,item:e.target.value}:x))} required>{items.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select><input aria-label="소요 수량" name="partqty" type="number" min=".000001" step="any" required value={p.qty} onChange={e=>setRows(old=>old.map((x,j)=>j===i?{...x,qty:e.target.value}:x))}/><Button danger onClick={()=>setRows(old=>old.filter((_,j)=>j!==i))}>삭제</Button></div>)}</div><Button onClick={()=>setRows(old=>[...old,{key:uid(),item:items[0]?.id||'',qty:1}])}>+ 자재 추가</Button></>}
function ProductionFields({data,id}){const [bom,setBom]=useState(id||data.boms[0]?.id||'');const [qty,setQty]=useState(1);const b=data.boms.find(x=>x.id===bom);return <><SelectField label="BOM" name="bom" options={data.boms.map(x=>[x.id,(data.items.find(i=>i.id===x.product)?.name||x.product)+' ('+x.id+')'])} value={bom} onChange={e=>setBom(e.target.value)} required/><label className="field"><span>생산 수량</span><input type="number" name="qty" min=".000001" step="any" value={qty} onChange={e=>setQty(e.target.value)} required/></label><div style={{marginTop:16}}><Table headers={['소요 자재','필요 수량','현재 재고']} rows={(b?.parts||[]).map(p=>{const i=data.items.find(x=>x.id===p.item);const need=Math.round(p.qty*Number(qty)*1e6)/1e6;return [i?.name||p.item,fmt(need)+' '+(i?.unit||''),<>{fmt(i?.stock||0)} {i?.unit||''} <Tag color={i&&!i.archivedAt&&need>0&&i.stock>=need?'green':'red'}>{i&&!i.archivedAt&&need>0&&i.stock>=need?'가능':'부족'}</Tag></>]})}/></div></>}
function Dashboard({data,onMove,onNav}){const low=data.items.filter(p=>!p.archivedAt&&(p.stock<p.min||p.stock===0));const total=data.items.reduce((n,p)=>n+p.stock*p.cost,0);const orders=data.orders.filter(o=>o.status==='발주완료');const days=Array.from({length:7},(_,i)=>{let t=new Date();t.setDate(t.getDate()-6+i);return t.toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})});const series=days.map(date=>({date,in:data.moves.filter(x=>x.date===date&&x.type==='입고').reduce((s,x)=>s+x.qty,0),out:data.moves.filter(x=>x.date===date&&x.type==='출고').reduce((s,x)=>s+x.qty,0)}));const max=Math.max(4,Math.ceil(Math.max(...series.flatMap(x=>[x.in,x.out]))/4)*4);const kpis=[['등록 품목',fmt(data.items.filter(p=>!p.archivedAt).length),'개','items','사용 중 품목 기준'],['총 재고 자산',money(total),'','money','현재 재고 × 매입 단가'],['재고 부족',fmt(low.length),'개','alert','안전재고 미달 및 품절'],['미입고 발주',fmt(orders.length),'건','orders','입고 대기 중']];
return <><PageHead title="대시보드" sub="오늘의 재고 현황과 업무 흐름을 한눈에 확인하세요."><Button primary onClick={()=>onMove('입고')}><Icon name="plus"/> 입고 등록</Button><Button onClick={()=>onMove('출고')}>출고 등록</Button></PageHead><div className="notice"><Icon name="alert"/> 가상 사업장 대시보드입니다. 변경한 내용은 이 브라우저에만 저장됩니다.</div><div className="kpis">{kpis.map(([label,value,unit,icon,sub])=><div className="card kpi" key={label}><div className="kpi-top">{label}<span className={'kpi-icon '+(icon==='alert'?'warn':'')}><Icon name={icon}/></span></div><div className="kpi-value">{value}<small>{unit}</small></div><div className="muted">{sub}</div></div>)}</div><div className="grid2"><section className="card"><div className="card-head"><div><h2>최근 7일 입출고 현황</h2><div className="muted">수량 합계 · 단위 혼합</div></div><div className="legend"><span><i className="dot" style={{background:'#416ad8'}}/>입고</span><span><i className="dot" style={{background:'#a9c0ed'}}/>출고</span></div></div><div className="chart"><div className="chart-axis">{[max,max*.75,max*.5,max*.25,0].map(x=><span key={x}>{fmt(x)}</span>)}</div><div className="chart-body">{series.map(x=><div key={x.date} className="bar-group"><div className="bars"><div className="bar" title={'입고 '+fmt(x.in)} style={{height:100*x.in/max+'%'}}/><div className="bar out" title={'출고 '+fmt(x.out)} style={{height:100*x.out/max+'%'}}/></div><div className="bar-label">{x.date.slice(5).replace('-','.')}</div></div>)}</div></div></section><section className="card"><CardHead title={<>재고 부족 알림 <Tag color="orange">{low.length}개</Tag></>}><Link onClick={()=>onNav('items','부족')}>전체 보기</Link></CardHead><div className="list">{low.length?low.slice(0,4).map(p=><div key={p.id} className="list-row"><div><b>{p.name}</b><div className="muted">{p.id} · 안전재고 {fmt(p.min)}{p.unit}</div></div><div style={{textAlign:'right'}}><StockStatus p={p}/><div className="muted">현재 {fmt(p.stock)}{p.unit}</div></div></div>):<div className="empty">부족 품목이 없습니다.</div>}</div></section></div><section className="card"><CardHead title="최근 입출고 내역"><Link onClick={()=>onNav('moves')}>전체 보기</Link></CardHead><MovementTable data={data} rows={data.moves.slice(0,5)}/></section></>}
function MovementTable({data,rows}){return <Table headers={['일자','구분','품목명','수량','거래처','비고']} rows={rows.map(m=>[m.date,<Tag color={m.type==='입고'?'green':'gray'}>{m.type}</Tag>,data.items.find(i=>i.id===m.item)?.name||m.item,<span className={m.type==='입고'?'positive':'negative'}>{m.type==='입고'?'+':'−'}{fmt(m.qty)} {data.items.find(i=>i.id===m.item)?.unit}</span>,data.partners.find(p=>p.id===m.partner)?.name||'—',m.memo])}/>}
function DemoApp({onSwitch,hosted=false}){
const [data,setData]=useState(()=>repo.load()),[page,setPage]=useState('training'),[query,setQuery]=useState(''),[filter,setFilter]=useState('전체'),[model,setModel]=useState(null),[message,setMessage]=useState(''),[menu,setMenu]=useState(false),[imports,setImports]=useState([]),[importError,setImportError]=useState('');
useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),3500);return()=>clearTimeout(t)},[message]);
const [lesson,setLesson]=useState(''),[guideIndex,setGuideIndex]=useState(0),[runDone,setRunDone]=useState(false);const [archiveTab,setArchiveTab]=useState('items');
const units=visibleUnits(industries[data.industry].bom),trainingProgress=progress(units,data.training||[]);
const activeItems=data.items.filter(x=>!x.archivedAt),activeBoms=data.boms.filter(x=>!x.archivedAt);
const item=id=>data.items.find(x=>x.id===id),partner=id=>data.partners.find(x=>x.id===id)?.name||'—',itemOpts=activeItems.map(x=>[x.id,x.name+' ('+x.id+')']),partnerOpts=[['','선택 안 함'],...data.partners.map(x=>[x.id,x.name])];
function commit(fn,msg,kind){const copy=structuredClone(data);fn(copy);copy.training=completedActions(data,copy,kind);const fresh=completedActions({...data,training:[]},copy,kind);repo.save(copy);setData(copy);setMessage(msg);if(fresh.includes(lesson))setRunDone(true)}
function nav(p,f='전체'){setPage(p);setFilter(f);setQuery('');setMenu(false)}
function changeIndustry(v){commit(x=>x.industry=v,'업종별 메뉴가 변경되었습니다.');if(!industries[v].bom&&lesson==='production'){setLesson('');setRunDone(false)}if(page==='bom'&&!industries[v].bom)nav('dashboard')}
function show(title,body,save,label,warning){setGuideIndex(0);setModel({title,body,save,label,confirm:warning})}
function confirm(title,body,save){show(title,<p>{body}</p>,save,'확인','정말 진행하시겠습니까?')}
function stopGuide(){setLesson('');setRunDone(false);setGuideIndex(0)}
function startAction(id){const step=lessons.find(x=>x.id===id);if(!step)return;setLesson(id);setRunDone(false);setGuideIndex(0);if(id==='import'){setImports([]);setImportError('')}nav(step.page);if(step.page==='archive')setArchiveTab('items')}
function chooseLesson(unit){if(!unit){stopGuide();nav('training');return}startAction(firstAction(unit,data.training||[]))}
function finishAction(){const unit=units.find(u=>u.actions.includes(lesson));const next=unit&&nextAction(unit,lesson);if(next){startAction(next);return}const remaining=[...units.slice(units.indexOf(unit)+1),...units.slice(0,units.indexOf(unit))].find(u=>!unitDone(u,data.training||[]));if(remaining)chooseLesson(remaining);else chooseLesson(null)}
function skipAction(){const unit=units.find(u=>u.actions.includes(lesson));const next=unit&&nextAction(unit,lesson);setModel(null);if(next)startAction(next);else{const following=units[units.indexOf(unit)+1];if(following)chooseLesson(following);else chooseLesson(null)}}
function resetTraining(){confirm('실습 데이터 초기화','이 브라우저의 가상 데이터와 학습 진행률을 초기화합니다. 실제 업무 데이터는 변경하지 않습니다.',()=>{setData(repo.reset());setLesson('');nav('training');setMessage('실습 초기화 완료')})}
function confirmReport(){const copy=structuredClone(data);copy.training=[...new Set([...(copy.training||[]),'report'])];repo.save(copy);setData(copy);setMessage('보고서 실습 완료');setRunDone(true)}
function demoRemoveItem(p){const linked=hasItemHistory(data,p);confirm(linked?'품목 보관':'품목 삭제',linked?'재고 또는 이력이 있는 품목을 보관합니다. 보관함에서 복원할 수 있습니다.':'연결 이력과 재고가 없는 품목을 영구 삭제합니다.',()=>{commit(x=>{if(linked)x.items.find(i=>i.id===p.id).archivedAt=today();else x.items=x.items.filter(i=>i.id!==p.id)},linked?'품목 보관 완료 · 보관함에서 복원 가능':'품목 삭제 완료');if(linked){setArchiveTab('items');nav('archive')}})}
function demoRestoreItem(p){confirm('품목 복원',p.name+' 품목을 다시 사용할 수 있게 복원합니다.',()=>commit(x=>{x.items.find(i=>i.id===p.id).archivedAt=''},'품목 복원 완료'))}
function demoRemoveBom(b){const used=data.production.some(p=>p.bom===b.id);confirm(used?'BOM 보관':'BOM 삭제',used?'생산 이력이 있는 BOM을 보관합니다. 보관함에서 복원할 수 있습니다.':'생산 이력이 없는 BOM을 영구 삭제합니다.',()=>{commit(x=>{if(used)x.boms.find(i=>i.id===b.id).archivedAt=today();else x.boms=x.boms.filter(i=>i.id!==b.id)},used?'BOM 보관 완료':'BOM 삭제 완료');if(used){setArchiveTab('boms');nav('archive')}})}
function demoRestoreBom(b){confirm('BOM 복원','보관 중인 BOM을 다시 사용할 수 있게 복원합니다.',()=>commit(x=>{x.boms.find(i=>i.id===b.id).archivedAt=''},'BOM 복원 완료'))}
function itemForm(p){const existing=!!p;p=p||{id:'',name:'',category:'상품',unit:'개',stock:0,min:0,cost:0,location:''};show(existing?'품목 수정':'품목 등록',<><div className="form-grid"><Field label="품목코드" name="id" value={p.id} required readOnly={existing}/><Field label="품목명" name="name" value={p.name} required/><SelectField label="분류" name="category" options={cats.map(x=>[x,x])} value={p.category}/><Field label="단위" name="unit" value={p.unit} required/><Field label="현재 재고" name="stock" type="number" value={p.stock} min="0" step="any" readOnly={existing} required/><Field label="안전재고" name="min" type="number" value={p.min} min="0" step="any" required/><Field label="매입 단가 (원)" name="cost" type="number" value={p.cost} min="0" step="any" required/><Field label="보관 위치" name="location" value={p.location}/></div><p className="form-note">{existing?'재고 수량 변경은 입출고 관리에서 처리하세요.':'최초 재고 수량을 입력하세요.'}</p></>,v=>commit(x=>{const i=validateItem(v,x.items,existing?p.id:'');if(existing)x.items[x.items.findIndex(z=>z.id===p.id)]={...p,...i,stock:p.stock};else x.items.push(i)},'품목을 저장했습니다.'),'저장',existing?'품목 정보를 정말 수정하시겠습니까?':undefined)}
function moveForm(type){show(type+' 등록',<><div className="form-grid"><SelectField label="품목" name="item" options={itemOpts} required/><Field label="수량" name="qty" type="number" min=".000001" step="any" required/><Field label="일자" name="date" type="date" value={today()} required/><SelectField label="거래처" name="partner" options={partnerOpts}/><label className="field full"><span>비고</span><textarea name="memo" rows="2"/></label></div><p className="form-note">등록 시 해당 품목의 재고가 {type==='입고'?'증가':'차감'}합니다.</p></>,v=>commit(x=>movement(x,{...v,type}),type+' 처리되었습니다.','movement'),'등록')}
function orderForm(){show('발주 등록',<div className="form-grid"><SelectField label="발주 품목" name="item" options={itemOpts} required/><SelectField label="매입 거래처" name="partner" options={data.partners.filter(x=>x.type!=='매출').map(x=>[x.id,x.name])} required/><Field label="발주 수량" name="qty" type="number" min=".000001" step="any" required/><Field label="발주일" name="date" type="date" value={today()} required/></div>,v=>commit(x=>{if(!v.item||!v.partner||!(Number(v.qty)>0))throw Error('발주 정보를 확인하세요.');x.orders.unshift({...v,id:'PO-'+uid().slice(0,8),qty:Number(v.qty),status:'발주완료'})},'발주 등록 완료'),'등록')}
function partnerForm(p){let old=p;p=p||{name:'',type:'매입',contact:'',phone:'',email:''};show(old?'거래처 수정':'거래처 등록',<div className="form-grid"><Field label="거래처명" name="name" value={p.name} required/><SelectField label="구분" name="type" options={['매입','매출','매입·매출'].map(x=>[x,x])} value={p.type}/><Field label="담당자" name="contact" value={p.contact}/><Field label="연락처" name="phone" value={p.phone}/><Field label="이메일" name="email" type="email" value={p.email}/></div>,v=>commit(x=>{if(!v.name.trim())throw Error('거래처명을 입력하세요.');const z={...v,id:old?.id||'V-'+uid().slice(0,8)};if(old)x.partners[x.partners.findIndex(i=>i.id===old.id)]=z;else x.partners.push(z)},'거래처 저장 완료'))}
function bomForm(b){if(activeItems.length<2){setMessage('사용 중인 품목을 두 개 이상 등록하세요.');return}show(b?'BOM 수정':'BOM 등록',<><SelectField label="생산할 완제품" name="product" options={itemOpts} value={b?.product} required/><p className="form-note">완제품 1단위에 필요한 원재료의 수량을 입력하세요.</p><BomParts items={activeItems} parts={b?.parts||[]}/></>,(v,fd)=>commit(x=>{const parts=fd.getAll('part').map((item,i)=>({item,qty:Number(fd.getAll('partqty')[i])}));if(!parts.length||parts.some(p=>!p.item||p.item===v.product||!(p.qty>0))||new Set(parts.map(p=>p.item)).size!==parts.length)throw Error('자재를 하나 이상 추가하고 완제품 및 중복 자재를 제외하세요.');const used=b&&x.production.some(p=>p.bom===b.id);const z={id:used||!b?'BOM-'+uid().slice(0,8):b.id,product:v.product,parts};if(used){x.boms.find(i=>i.id===b.id).archivedAt=today();x.boms.push(z)}else if(b)x.boms[x.boms.findIndex(i=>i.id===b.id)]=z;else x.boms.push(z)},'BOM 저장 완료'))}
function productionForm(b){if(!activeBoms.length){setMessage('먼저 BOM을 등록하세요.');return}show('생산 등록',<><ProductionFields data={{...data,boms:activeBoms}} id={b?.id}/><p className="form-note">원재료 출고 및 완제품 입고가 자동 반영됩니다.</p></>,v=>commit(x=>produce(x,v.bom,v.qty),'생산 완료 · 재고를 반영했습니다.'),'생산 처리')}
function exportItems(template=false){downloadCSV(template?'FLOW_ERP_품목_양식.csv':'FLOW_ERP_품목.csv',[columns,...(template?[[data.items.some(p=>p.id==='P-011')?'EDU-'+uid().slice(0,8):'P-011','새 품목','상품','개',10,5,1000,'A-01']]:data.items.map(p=>[p.id,p.name,p.category,p.unit,p.stock,p.min,p.cost,p.location]))])}
async function importFile(file){setImports([]);setImportError('');if(!file)return;try{const rows=mapRows(await readRows(file)),seen=[...data.items];if(!rows.length)throw Error('등록할 품목이 없습니다.');const result=rows.map((r,i)=>{try{const p=validateItem(r,seen);seen.push(p);return p}catch(e){throw Error((i+2)+'행: '+e.message)}});setImports(result)}catch(e){setImportError(e.message)}}
const search=(s)=>String(s).toLowerCase().includes(query.toLowerCase());
const filters=(opts,placeholder)=> <div className="filter">{placeholder&&<input placeholder={placeholder} value={query} onChange={e=>setQuery(e.target.value)}/>} {opts&&<select value={filter} onChange={e=>setFilter(e.target.value)}>{opts.map(x=><option key={x}>{x}</option>)}</select>}</div>;
const currentSteps=guideSteps(lesson,model?.title,imports.length>0);
const currentIndex=Math.min(guideIndex,Math.max(0,currentSteps.length-1));
const guideVisible=!!lesson&&!runDone&&lessons.some(x=>x.id===lesson&&x.page===page)&&currentSteps.length>0;
let content;
if(page==='training')content=<TrainingPanel units={units} completed={data.training||[]} selected={lesson} onSelect={chooseLesson} onExit={onSwitch} onReset={resetTraining}/>;
else if(page==='archive')content=<><PageHead title="보관함" sub="사용하지 않는 품목 및 BOM을 한곳에서 관리하세요."/><ArchivePanel items={data.items} boms={data.boms} tab={archiveTab} onTab={setArchiveTab} onItems={()=>nav('items')} onBoms={industries[data.industry].bom?()=>nav('bom'):null} onItemRestore={demoRestoreItem} onBomRestore={demoRestoreBom}/></>;
else if(page==='dashboard')content=<Dashboard data={data} onMove={moveForm} onNav={nav}/>;
else if(page==='items'){let rows=activeItems.filter(p=>[p.id,p.name,p.category,p.location].some(search)&&(filter==='전체'||(filter==='부족'?(p.stock<p.min||p.stock===0):p.category===filter)));content=<><PageHead title="품목 관리" sub="품목 정보를 관리하고 현재 재고를 확인하세요."><Button onClick={()=>{setArchiveTab('items');nav('archive')}}>보관함 ({data.items.filter(p=>p.archivedAt).length})</Button><Button onClick={()=>exportItems()}><Icon name="download"/> 내보내기</Button><Button data-tour="item" primary onClick={()=>itemForm()}><Icon name="plus"/> 품목 등록</Button></PageHead><section className="card">{filters(['전체','부족',...new Set(data.items.map(x=>x.category))],'품목명, 코드 검색')}<Table headers={['품목코드','품목명','분류','현재 재고','안전재고','단가','보관위치','상태','관리']} rows={rows.map(p=>[p.id,<><strong>{p.name}</strong>{p.dataSource&&p.dataSource!=='직접 등록'&&<div className="muted">{p.dataSource==='KORAIL_DISTRIBUTION_20260928'?'코레일유통':p.dataSource==='PPS'?'조달청':p.dataSource}</div>}</>,p.category,fmt(p.stock)+' '+p.unit,fmt(p.min),money(p.cost),p.location,<StockStatus p={p}/>,<><Link onClick={()=>itemForm(p)}>수정</Link><Link data-tour={hasItemHistory(data,p)?'archive':undefined} onClick={()=>demoRemoveItem(p)}>{hasItemHistory(data,p)?'보관':'삭제'}</Link></>])}/><div className="table-foot">총 {rows.length}개 품목</div></section></>}
else if(page==='moves'){const rows=data.moves.filter(m=>(filter==='전체'||m.type===filter)&&[item(m.item)?.name,m.item,partner(m.partner),m.memo].some(search));content=<><PageHead title="입출고 관리" sub="입고와 출고를 기록하면 품목 재고가 자동으로 반영됩니다."><Button data-tour="in" primary onClick={()=>moveForm('입고')}><Icon name="plus"/> 입고 등록</Button><Button data-tour="out" onClick={()=>moveForm('출고')}><Icon name="plus"/> 출고 등록</Button></PageHead><section className="card">{filters(['전체','입고','출고'],'품목명, 거래처 검색')}<MovementTable data={data} rows={rows}/><div className="table-foot">총 {rows.length}건</div></section></>}
else if(page==='orders'){const rows=data.orders.filter(o=>filter==='전체'||o.status===filter);content=<><PageHead title="발주 관리" sub="구매 발주를 등록하고 입고 완료 시 재고에 반영하세요."><Button data-tour="order" primary onClick={orderForm}><Icon name="plus"/> 발주 등록</Button></PageHead><section className="card">{filters(['전체','발주완료','입고완료','취소'])}<Table headers={['발주번호','발주일','거래처','품목','수량','상태','관리']} rows={rows.map(o=>[o.id,o.date,partner(o.partner),item(o.item)?.name,fmt(o.qty),<Tag color={o.status==='입고완료'?'green':o.status==='취소'?'gray':'orange'}>{o.status}</Tag>,o.status==='발주완료'?<><Link data-tour="receive" onClick={()=>confirm('발주 입고 처리','발주 수량 전부를 입고 처리하시겠습니까?',()=>commit(x=>receive(x,o.id),'발주 입고 완료'))}>입고 처리</Link><Link onClick={()=>confirm('발주 취소','발주를 취소하시겠습니까?',()=>commit(x=>x.orders.find(z=>z.id===o.id).status='취소','발주 취소 완료'))}>취소</Link></>:'—'])}/><div className="table-foot">총 {rows.length}건</div></section></>}
else if(page==='partners')content=<><PageHead title="거래처 관리" sub="매입 및 매출 거래처의 연락처를 관리하세요."><Button data-tour="partner" primary onClick={()=>partnerForm()}><Icon name="plus"/> 거래처 등록</Button></PageHead><section className="card">{filters(null,'거래처명 검색')}<Table headers={['코드','거래처명','구분','담당자','연락처','이메일','관리']} rows={data.partners.filter(p=>search(p.name)).map(p=>[p.id,<strong>{p.name}</strong>,<Tag>{p.type}</Tag>,p.contact,p.phone,p.email,<><Link onClick={()=>partnerForm(p)}>수정</Link><Link onClick={()=>confirm('거래처 삭제','거래처를 삭제하시겠습니까?',()=>commit(x=>{if(x.moves.some(m=>m.partner===p.id)||x.orders.some(o=>o.partner===p.id))throw Error('연결된 거래 이력이 있습니다.');x.partners=x.partners.filter(i=>i.id!==p.id)},'거래처 삭제 완료'))}>삭제</Link></>])}/></section></>;
else if(page==='bom')content=<><PageHead title={data.industry==='food'?'레시피 · 생산관리':names.bom} sub="제품별 자재명세서를 만들고 생산 시 원재료 차감 및 완제품 입고를 처리하세요."><Button onClick={()=>{setArchiveTab('boms');nav('archive')}}>보관 BOM ({data.boms.filter(b=>b.archivedAt).length})</Button><Button primary onClick={()=>bomForm()}><Icon name="plus"/> BOM 등록</Button><Button data-tour="production" onClick={()=>productionForm()}>생산 등록</Button></PageHead><section className="card" style={{marginBottom:20}}><CardHead title="자재명세서 (BOM)"/><Table headers={['BOM 코드','생산 품목','소요 자재 (완제품 1단위 기준)','관리']} rows={activeBoms.map(b=>[b.id,<strong>{item(b.product)?.name}</strong>,b.parts.map(p=><div key={p.item}>{item(p.item)?.name} {fmt(p.qty)} {item(p.item)?.unit}</div>),<><Link onClick={()=>bomForm(b)}>수정</Link><Link onClick={()=>productionForm(b)}>생산</Link><Link onClick={()=>demoRemoveBom(b)}>{data.production.some(p=>p.bom===b.id)?'보관':'삭제'}</Link></>])}/></section><section className="card"><CardHead title="생산 이력"/><Table headers={['생산일','BOM 코드','완제품','생산수량','상태']} rows={data.production.map(p=>[p.date,p.bom,item(p.product)?.name,fmt(p.qty),<Tag color="green">생산완료</Tag>])}/></section></>;
else if(page==='reports')content=<><PageHead title="재고 보고서" sub="재고 자산, 부족 수량 및 기간별 입출고를 확인하고 내려받으세요."/><ReportsPanel data={data} demo onNav={nav}/></>;
else if(page==='import')content=<><PageHead title="엑셀 가져오기" sub="엑셀 또는 CSV 파일에서 품목 정보를 일괄 등록하세요."><Button data-tour="import-template" onClick={()=>exportItems(true)}><Icon name="download"/> 양식 다운로드</Button></PageHead><section className="card section"><h3>품목 일괄 등록</h3><p className="sub">첫 번째 시트의 헤더를 양식에 맞춰 작성하세요. 기존 품목코드와 중복되거나 잘못된 수량은 등록할 수 없습니다.</p><div className="drop"><Icon name="import"/><div><strong>파일 선택 (.xlsx, .csv)</strong></div><div className="muted">최대 10MB · 새 품목 등록 전용</div><input data-tour="import-file" type="file" accept=".xlsx,.csv,.tsv" onChange={e=>importFile(e.target.files[0])}/></div>{importError&&<div className="err">{importError}</div>}{imports.length>0&&<><h3>미리보기 · {imports.length}개</h3><Table headers={columns} rows={imports.slice(0,30).map(p=>[p.id,p.name,p.category,p.unit,p.stock,p.min,p.cost,p.location])}/><Button data-tour="import-submit" primary onClick={()=>{try{commit(x=>imports.forEach(p=>x.items.push(validateItem(p,x.items))),imports.length+'개 품목 등록 완료','import');setImports([]);nav('items');if(lesson==='import'){setLesson('import');nav('import')}}catch(e){setImportError(e.message)}}}>검증된 품목 등록</Button></>}</section></>;
else content=<><PageHead title="환경 설정" sub="사업장 설정과 데이터 저장 방식을 확인하세요."/><div className="settings-grid"><section className="card section"><h3>사업장 정보</h3><form key={data.company+data.industry} onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);commit(x=>{x.company=fd.get('company');x.industry=fd.get('industry')},'환경 설정을 저장했습니다.')}}><Field label="사업장명" name="company" value={data.company} required/><SelectField label="업종" name="industry" options={Object.entries(industries).map(([k,v])=>[k,v.name])} value={data.industry}/><p className="form-note">제조·가공 및 음식점·카페 업종은 BOM/레시피 생산 메뉴가 자동 활성화됩니다.</p><Button type="submit" primary>설정 저장</Button></form></section><section className="card section"><h3>데이터 및 연동</h3><p>현재 저장 방식: 브라우저 로컬 저장소</p><p className="sub">현재 외부 API 및 Google Sheets는 연결되지 않았습니다.</p><div className="actions" style={{marginTop:18}}><Button onClick={()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download='FLOW_ERP_backup_'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>JSON 백업</Button><Button danger onClick={()=>confirm('가상 데이터 초기화','현재 브라우저에 저장된 모든 변경사항을 지우고 초기 가상 데이터로 되돌립니다.',()=>{setData(repo.reset());setLesson('');nav('training');setMessage('초기화 완료')})}>가상 데이터 초기화</Button></div></section></div></>;
const navButton=p=><button key={p} aria-current={p===page?'page':undefined} className={'nav '+(p===page?'active':'')} onClick={()=>nav(p)}><Icon name={p}/>{p==='bom'&&data.industry==='food'?'레시피 · 생산관리':names[p]}{p==='archive'&&<span className="nav-count">{data.items.filter(x=>x.archivedAt).length+data.boms.filter(x=>x.archivedAt).length}</span>}</button>;
return <><aside id="sidebar" className={menu?'open':''}><div className="brand"><div className="logo">F</div><div>FLOW ERP<small>INVENTORY MANAGEMENT</small></div></div><div className="workspace"><label htmlFor="industry">사업장 업종</label><select id="industry" value={data.industry} onChange={e=>changeIndustry(e.target.value)}>{Object.entries(industries).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}</select></div><button className={'nav sidebar-training '+(page==='training'?'active':'')} onClick={()=>chooseLesson(null)}><Icon name="training"/> 사용 안내 <span className="nav-count">{trainingProgress.done}/{trainingProgress.total}</span></button><div className="nav-caption">업무 공간</div>{navButton('dashboard')}<div className="nav-caption">재고 · 구매</div>{['items','moves','orders','partners'].map(navButton)}{industries[data.industry].bom&&<><div className="nav-caption">생산</div>{navButton('bom')}</>}<div className="nav-caption">데이터 · 설정</div>{navButton('archive')}{navButton('reports')}{navButton('import')}{navButton('settings')}<div className="sidefoot"><b>FLOW ERP</b><br/>V8.1 · 학습 모드</div></aside>{menu&&<button className="sidebar-overlay" aria-label="메뉴 닫기" onClick={()=>setMenu(false)}/>}<main><header><div className="actions"><button className="btn menu-toggle" onClick={()=>setMenu(!menu)} aria-label="메뉴"><Icon name="menu"/></button><div className="crumb">업무 공간 / <b>{page==='bom'&&data.industry==='food'?'레시피 · 생산관리':names[page]}</b></div></div><div className="header-right"><Button onClick={onSwitch}>{hosted?'실제 업무 로그인':'실제 업무로 돌아가기'}</Button><span className="demo">가상 데이터</span><span className="date">{today()}</span><div className="avatar">관</div><span className="username">관리자</span></div></header><div id="content">{page!=='training'&&<><div className="training-global"><span><Icon name="training"/> 학습 모드 · 가상 데이터만 사용합니다. 실제 업무 데이터는 변경되지 않습니다.</span><Button onClick={()=>chooseLesson(null)}>사용 안내</Button></div>{lesson&&<TrainingPanel units={units} compact completed={data.training||[]} selected={lesson} onSelect={chooseLesson} onManual={confirmReport} runDone={runDone} onNext={finishAction} onStop={stopGuide} reportReady={page==='reports'&&guideIndex>=4}/>}</>}{content}</div></main>{model&&<Modal model={model} close={()=>{setModel(null);setGuideIndex(0)}}/>}{guideVisible&&<GuidedTour step={currentSteps[currentIndex]} index={currentIndex} total={currentSteps.length} modal={!!model} onNext={()=>setGuideIndex(i=>Math.min(i+1,currentSteps.length-1))} onPrev={()=>setGuideIndex(i=>Math.max(0,i-1))} onStop={stopGuide} onSkip={skipAction}/>}<div id="toast" style={{display:message?'block':'none'}} role="status">{message}</div></>
}

// Sheets mode is intentionally separate from the original demo storage.
function LiveOrderFields({items,suppliers}){
  const [itemId,setItemId]=useState(items[0]?.id||'');
  const [price,setPrice]=useState(items[0]?.cost||0);
  const [qty,setQty]=useState('1');
  function changeItem(e){const id=e.target.value;setItemId(id);setPrice(items.find(p=>p.id===id)?.cost||0)}
  return <div className="form-grid">
    <SelectField label="매입 거래처" name="partner" options={suppliers.map(p=>[p.id,p.name])} required/>
    <label className="field"><span>발주 품목</span><select name="item" value={itemId} onChange={changeItem} required>{items.map(p=><option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}</select></label>
    <label className="field"><span>발주 수량</span><input name="qty" type="number" min=".000001" step="any" required value={qty} onChange={e=>setQty(e.target.value)}/></label>
    <label className="field"><span>발주 단가 (원)</span><input name="unitPrice" type="number" min="0" step="any" value={price} onChange={e=>setPrice(e.target.value)} required/></label>
    <Field label="발주일" name="date" type="date" value={today()} required/>
    <div className="field"><span>예상 발주금액 (세금 별도 계산 없음)</span><strong>{money(Number(qty)*Number(price))}</strong></div>
  </div>;
}
function LiveApp({onSwitch,onLogout}){
  const [items,setItems]=useState([]);
  const [moves,setMoves]=useState([]);
  const [partners,setPartners]=useState([]);
  const [orders,setOrders]=useState([]);
  const [boms,setBoms]=useState([]);
  const [production,setProduction]=useState([]);
  const [page,setPage]=useState('dashboard');
  const [archiveTab,setArchiveTab]=useState('items');
  const [industry,setIndustry]=useState(()=>repo.load().industry);
  const [settings,setSettings]=useState(null),[settingsError,setSettingsError]=useState(''),[showCatalog,setShowCatalog]=useState(false),[settingBusy,setSettingBusy]=useState(false);
  const [status,setStatus]=useState('loading');
  const [error,setError]=useState('');
  const [model,setModel]=useState(null);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('전체');
  const [menu,setMenu]=useState(false);
  const [message,setMessage]=useState('');
  const mounted=useRef(false),requestId=useRef(0);
  async function refresh(){
    const id=++requestId.current;
    setStatus('loading');setError('');
    try{
      const result=await inventorySnapshot();
      if(mounted.current&&id===requestId.current){setItems(result.items);setMoves(result.moves);setPartners(result.partners);setOrders(result.orders);setBoms(result.boms);setProduction(result.production);setStatus('ready')}
      return true;
    }catch(err){
      if(mounted.current&&id===requestId.current){setError(err.message);setStatus('error')}
      return false;
    }
  }
  async function loadSettings(){try{const v=await getSettings();if(mounted.current){setSettings(v);setIndustry(v.industry);setSettingsError('')}}catch(e){if(mounted.current)setSettingsError(e.message)}}
  useEffect(()=>{mounted.current=true;refresh();loadSettings();return()=>{mounted.current=false;requestId.current++}},[]);
  function settingsSaved(v){setSettings(v);setIndustry(v.industry);setMessage('사업장 설정 저장 완료');if(page==='bom'&&!industries[v.industry].bom)nav('dashboard')}
  async function changeLiveIndustry(v){if(!settings)return;if(!settings.businessName){nav('settings');setMessage('먼저 사업장명을 입력하고 업종을 저장하세요.');return}setSettingBusy(true);try{settingsSaved(await saveSettings({...settings,industry:v}))}catch(e){setMessage(e.message)}finally{setSettingBusy(false)}}
  useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),4000);return()=>clearTimeout(t)},[message]);
  function nav(p,f='전체'){setPage(p);setFilter(f);setQuery('');setMenu(false)}
  async function finishWrite(message,page){
    setMessage(message);nav(page);
    if(!await refresh())setMessage('서버 저장 성공 · 목록 재조회가 필요합니다.');
  }
  const activeItems=items.filter(i=>!i.archivedAt);
  const activeBoms=boms.filter(b=>!b.archivedAt);
  function openItem(existing=null,reference=null){
    if(status!=='ready')return;
    const p=existing||{id:'',name:'',category:'상품',unit:'개',stock:0,min:0,cost:0,salePrice:0,barcode:'',specification:'',location:'',...reference};
    setModel({
      title:existing?'품목 수정':'품목 등록',
      confirm:existing?'품목 정보를 정말 수정하시겠습니까? 기존 재고와 거래 이력은 유지됩니다.':undefined,
      label:'Google Sheets에 저장',
      body:<><div className="form-grid">
        <Field label="품목코드" name="id" value={p.id} required readOnly={!!existing}/>
        <Field label="품목명" name="name" value={p.name} required/>
        <SelectField label="분류" name="category" options={[...new Set([...cats,p.category])].map(c=>[c,c])} value={p.category}/>
        <Field label="단위" name="unit" value={p.unit} required/>
        {existing?<div className="field"><span>현재 재고 (확인용)</span><strong>{fmt(p.stock)} {p.unit}</strong><small className="muted">재고 수량은 기록의 일관성을 위해 입출고 관리에서 조정하세요.</small></div>:<Field label="초기 재고" name="stock" type="number" value={p.stock} min="0" step="any" required/>}
        <Field label="안전재고" name="min" type="number" value={p.min} min="0" step="any" required/>
        <Field label="매입 단가 (원)" name="cost" type="number" value={p.cost} min="0" step="any" required/>
        <Field label="판매 단가 (원)" name="salePrice" type="number" value={p.salePrice} min="0" step="any" required/>
        <Field label="바코드" name="barcode" value={p.barcode}/>
        <Field label="규격" name="specification" value={p.specification}/>
        <Field label="보관 위치" name="location" value={p.location}/>
      </div><p className="form-note">{existing?'품목코드와 현재 재고는 수정할 수 없습니다. 재고는 입출고 관리에서 변경하세요.':'저장하면 Google Sheets의 ITEMS 시트에 새로운 행이 등록됩니다.'}</p></>,
      save:async v=>{
        const item=validateItem({...v,stock:existing?p.stock:v.stock},items,existing?p.id:'');
        const data={...item,barcode:v.barcode,specification:v.specification,salePrice:Number(v.salePrice),dataSource:reference?.dataSource};
        if(existing)await updateItem(data);else await createItem(data);
        await finishWrite(existing?'품목 수정 완료':'품목 등록 완료','items');
      }
    });
  }
  function openDelete(p){
    if(status!=='ready')return;
    const linked=hasItemHistory({moves,orders,boms,production},p);
    setModel({
      title:linked?'품목 보관 (목록에서 삭제)':'품목 삭제',
      label:linked?'보관 처리':'삭제',
      confirm:linked?'정말 목록에서 제외하시겠습니까? 재고와 연결 이력은 보존되며 왼쪽 보관함에서 복원할 수 있습니다.':'정말 영구 삭제하시겠습니까? 복구할 수 없습니다.',
      body:<><p><strong>{p.name} ({p.id})</strong></p><p className="form-note">{linked?'재고 또는 거래 이력이 있는 품목이라 영구 삭제 대신 보관합니다. 일반 목록·신규 입출고 및 발주에서 제외되며 재고 자산과 과거 이력은 유지됩니다. 진행 중 발주는 입고 처리할 수 있고 생산에는 품목 복원이 필요합니다.':'재고 0이고 연결 이력이 없어 영구 삭제할 수 있습니다.'}</p></>,
      save:async()=>{if(linked){await archiveItem(p.id);setArchiveTab('items')}else await deleteItem(p.id);await finishWrite(linked?'품목 보관 완료 · 보관함에서 복원 가능':'품목 삭제 완료',linked?'archive':'items')}
    });
  }
  function openItemRestore(p){
    setModel({title:'품목 복원',label:'복원',confirm:'정말 이 품목을 사용 중 상태로 복원하시겠습니까?',body:<p>{p.name} 품목을 다시 일반 목록에서 사용할 수 있게 합니다.</p>,
      save:async()=>{await restoreItem(p.id);await finishWrite('품목 복원 완료','archive')}});
  }
  function openMove(type){
    if(status!=='ready'||!activeItems.length){setMessage('연결 상태와 등록 품목을 확인하세요.');return}
    const movementId='MV-'+uid();
    setModel({
      title:type+' 등록',
      label:type+' 처리',
      body:<><div className="form-grid">
        <SelectField label="품목" name="item" options={activeItems.map(p=>[p.id,p.name+' ('+p.id+' · 재고 '+fmt(p.stock)+' '+p.unit+')'])} required/>
        <Field label="수량" name="qty" type="number" min=".000001" step="any" required/>
        <Field label="일자" name="date" type="date" value={today()} required/>
        <SelectField label="거래처" name="partner" options={[['','선택 안 함'],...partners.map(p=>[p.id,p.name])]} />
        <label className="field full"><span>비고</span><textarea name="memo" rows="2"/></label>
      </div><p className="form-note">재고 수량과 입출고 이력이 함께 저장됩니다. 출고 수량이 현재 재고를 초과하면 저장할 수 없습니다.</p></>,
      save:async v=>{
        await createMovement({id:movementId,...v,type,qty:Number(v.qty)});
        await finishWrite(type+' 처리 완료','moves');
      }
    });
  }
  function openPartner(existing=null){
    if(status!=='ready')return;
    const p=existing||{id:'V-'+uid().slice(0,8),name:'',businessNumber:'',type:'매입',representative:'',phone:'',email:'',address:'',businessStatus:'미확인'};
    setModel({
      title:existing?'거래처 수정':'거래처 등록',
      confirm:existing?'정말 거래처 정보를 수정하시겠습니까?':undefined,
      label:'저장',
      body:<><div className="form-grid">
        <Field label="거래처코드" name="id" value={p.id} required readOnly={!!existing}/>
        <Field label="거래처명" name="name" value={p.name} required/>
        <Field label="사업자등록번호 (선택)" name="businessNumber" value={p.businessNumber} placeholder="숫자 10자리"/>
        <SelectField label="거래 구분" name="type" options={['매입','매출','매입·매출'].map(x=>[x,x])} value={p.type} required/>
        <Field label="대표자" name="representative" value={p.representative}/>
        <Field label="연락처" name="phone" value={p.phone}/>
        <Field label="이메일" name="email" type="email" value={p.email}/>
        <Field label="주소" name="address" value={p.address}/>
      </div><p className="form-note">등록 후 거래처 목록에서 국세청 사업자 상태를 조회할 수 있습니다.</p></>,
      save:async v=>{
        const data={...v,id:v.id.trim()};
        if(existing)await updatePartner(data);else await createPartner(data);
        await finishWrite(existing?'거래처 수정 완료':'거래처 등록 완료','partners');
      }
    });
  }
  function openPartnerStatus(p){
    setModel({title:'국세청 사업자 상태 조회',label:'조회 및 반영',body:<><p>{p.name} · {p.businessNumber}</p><p className="form-note">국세청에 등록된 사업자번호의 영업 상태만 조회합니다. 대표자·상호 진위확인은 아닙니다.</p></>,save:async()=>{const r=await checkPartner(p.id);await finishWrite('조회 결과: '+r.status+(r.taxType?' · '+r.taxType:''),'partners')}})
  }
  function openPartnerDelete(p){
    if(status!=='ready')return;
    setModel({title:'거래처 삭제',label:'삭제',confirm:'정말 거래처를 삭제하시겠습니까? 연결된 거래 이력은 보호됩니다.',
      body:<><p><strong>{p.name}</strong> 거래처를 삭제하시겠습니까?</p><p className="form-note">발주 또는 입출고 이력이 있는 거래처는 삭제할 수 없습니다.</p></>,
      save:async()=>{await deletePartner(p.id);await finishWrite('거래처 삭제 완료','partners')}});
  }
  const suppliers=partners.filter(p=>p.type==='매입'||p.type==='매입·매출');
  function openOrder(){
    if(status!=='ready')return;
    if(!suppliers.length||!activeItems.length){setMessage('매입 거래처와 품목을 먼저 등록하세요.');return}
    const id='PO-'+uid();
    setModel({title:'발주 등록',label:'발주 등록',
      body:<><LiveOrderFields items={activeItems} suppliers={suppliers}/><p className="form-note">발주 등록만으로 재고는 늘지 않습니다. 실제 입고 후 발주 목록의 입고 처리를 실행하세요.</p></>,
      save:async v=>{await createOrder({id,...v,qty:Number(v.qty),unitPrice:Number(v.unitPrice)});await finishWrite('발주 등록 완료','orders')}});
  }
  function openOrderAction(o,receive){
    if(status!=='ready'||o.status!=='발주완료')return;
    setModel({
      title:receive?'발주 입고 처리':'발주 취소',
      confirm:receive?'정말 이 발주를 전량 입고 처리하시겠습니까?':'정말 이 발주를 취소하시겠습니까?',
      label:receive?'전량 입고':'발주 취소',
      body:<><p><strong>{items.find(p=>p.id===o.item)?.name||o.item}</strong> · {fmt(o.qty)} {items.find(p=>p.id===o.item)?.unit}</p><p className="form-note">{receive?'발주 수량 전부를 입고 처리합니다. 재고, 입출고 이력, 발주 상태가 함께 변경됩니다.':'발주를 취소합니다. 재고는 변경되지 않으며 취소 기록은 유지됩니다.'}</p></>,
      save:async()=>{if(receive)await receiveOrder(o.id);else await cancelOrder(o.id);await finishWrite(receive?'발주 입고 완료':'발주 취소 완료','orders')}
    });
  }
  function openBom(existing=null){
    if(status!=='ready')return;
    if(activeItems.length<2){setMessage('사용 중인 완제품과 원재료를 먼저 등록하세요.');return}
    const used=existing&&production.some(p=>p.bom===existing.id);
    const p=existing||{id:'BOM-'+uid(),product:activeItems[0].id,parts:[{item:activeItems[1].id,qty:1}]};
    const newId=used?'BOM-'+uid():p.id;
    const choices=items.map(i=>[i.id,i.name+' ('+i.id+')'+(i.archivedAt?' · 보관됨':'')]);
    setModel({
      title:used?'BOM 수정 · 새 버전':existing?'BOM 수정':'BOM 등록',label:'저장',
      confirm:used?'정말 BOM을 수정하시겠습니까? 기존 BOM과 생산 이력은 보존되고 수정본이 새 BOM으로 저장됩니다.':existing?'정말 BOM 정보를 수정하시겠습니까?':undefined,
      body:<><Field label={used?'새 BOM 코드':'BOM 코드'} name="id" value={newId} required readOnly={!!existing&&!used}/><SelectField label="생산할 완제품" name="product" options={choices} value={p.product} required/><p className="form-note">{used?'생산 이력이 있는 BOM은 과거 레시피를 보존합니다. 저장하면 수정본이 새 BOM으로 등록되고 기존 BOM은 보관됩니다.':'완제품 1단위 생산에 들어가는 원재료와 소요량을 입력하세요.'} 보관된 품목은 먼저 복원하거나 다른 품목을 선택하세요.</p><BomParts items={items.map(i=>({...i,name:i.name+(i.archivedAt?' · 보관됨':'')}))} parts={p.parts}/></>,
      save:async(v,fd)=>{
        const parts=fd.getAll('part').map((item,i)=>({item,qty:Number(fd.getAll('partqty')[i])}));
        if(!activeItems.some(x=>x.id===v.product)||!parts.length||parts.some(x=>!activeItems.some(i=>i.id===x.item)||x.item===v.product||!Number.isFinite(x.qty)||x.qty<=0)||new Set(parts.map(x=>x.item)).size!==parts.length)throw Error('사용 중인 유효한 자재를 하나 이상 선택하고 중복·보관 자재를 제거하세요.');
        const data={id:v.id.trim(),product:v.product,parts};
        if(used)await reviseBom({...data,oldId:p.id});else if(existing)await updateBom(data);else await createBom(data);
        await finishWrite(used?'BOM 새 버전 저장 완료':existing?'BOM 수정 완료':'BOM 등록 완료','bom');
      }
    });
  }
  function openBomDelete(b){
    if(status!=='ready')return;
    const used=production.some(p=>p.bom===b.id);
    setModel({title:used?'BOM 보관 (목록에서 삭제)':'BOM 삭제',label:used?'보관 처리':'삭제',
      confirm:used?'정말 BOM을 보관하시겠습니까? 기존 생산 이력은 보존됩니다.':'정말 BOM을 영구 삭제하시겠습니까?',
      body:<><p><strong>{b.id}</strong></p><p className="form-note">{used?'이미 생산에 사용된 BOM은 보관 처리하여 신규 생산에서 제외하며 과거 생산 이력을 유지합니다.':'생산 이력이 없는 BOM과 소요 자재 상세를 삭제합니다.'}</p></>,
      save:async()=>{if(used){await archiveBom(b.id);setArchiveTab('boms')}else await deleteBom(b.id);await finishWrite(used?'BOM 보관 완료 · 보관함에서 복원 가능':'BOM 삭제 완료',used?'archive':'bom')}});
  }
  function openBomRestore(b){
    setModel({title:'BOM 복원',label:'복원',confirm:'정말 기존 BOM을 다시 사용할 수 있게 복원하시겠습니까?',body:<p>보관 중인 BOM을 복원합니다. 새 BOM도 유지됩니다. 생산 시 원하는 BOM을 선택하세요.</p>,
      save:async()=>{await restoreBom(b.id);await finishWrite('BOM 복원 완료','archive')}});
  }
  function openProduction(b=null){
    if(status!=='ready'||!activeBoms.length){setMessage('먼저 사용 중인 BOM을 등록하세요.');return}
    const id='PR-'+uid();
    setModel({title:'생산 등록',label:'생산 처리',
      body:<><Field label="생산일" name="date" type="date" value={today()} required/><ProductionFields data={{items,boms:activeBoms}} id={b?.id}/><p className="form-note">선택한 BOM의 원재료 출고, 완제품 입고, 생산 이력이 함께 저장됩니다. 재료 부족 또는 보관 품목 포함 시 생산을 차단합니다.</p></>,
      save:async v=>{await createProduction({id,bom:v.bom,date:v.date,qty:Number(v.qty)});await finishWrite('생산 완료 · 재고 반영','bom')}});
  }
  const inventory={items,moves,partners,orders,boms,production};
  const days=Array.from({length:7},(_,i)=>{let t=new Date();t.setDate(t.getDate()-6+i);return t.toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})});
  const series=days.map(date=>({date,in:moves.filter(x=>x.date===date&&x.type==='입고').reduce((sum,x)=>sum+x.qty,0),out:moves.filter(x=>x.date===date&&x.type==='출고').reduce((sum,x)=>sum+x.qty,0)}));
  const max=Math.max(4,Math.ceil(Math.max(...series.flatMap(x=>[x.in,x.out]))/4)*4);
  const navButton=p=><button key={p} aria-current={p===page?'page':undefined} className={'nav '+(p===page?'active':'')} onClick={()=>nav(p)}><Icon name={p}/>{p==='bom'&&industry==='food'?'레시피 · 생산관리':names[p]}{p==='archive'&&<span className="nav-count">{items.filter(x=>x.archivedAt).length+boms.filter(x=>x.archivedAt).length}</span>}</button>;
  const low=activeItems.filter(p=>p.stock<p.min||p.stock===0);
  const rows=items.filter(p=>[p.id,p.name,p.category,p.location,p.barcode].some(x=>String(x||'').toLowerCase().includes(query.toLowerCase()))&&(filter==='보관'?!!p.archivedAt:!p.archivedAt&&(filter==='전체'||(filter==='부족'?(p.stock<p.min||p.stock===0):p.category===filter))));
  const connection=<div className="notice" role="status"><Icon name={status==='error'?'alert':'items'}/>{status==='ready'?'Google Sheets 연결 완료 · 품목 · 입출고 · 거래처 · 발주 · BOM 연동':status==='loading'?'Google Sheets 연결 중…':('연결 오류: '+error)}<Button onClick={refresh} disabled={status==='loading'}>새로고침</Button></div>;
  let content;
  if(page==='dashboard'){
    const kpis=[['등록 품목',fmt(activeItems.length),'개','items','사용 중 · 보관 '+(items.length-activeItems.length)+'개'],['총 재고 자산',money(items.reduce((n,p)=>n+p.stock*p.cost,0)),'','money','현재 재고 × 매입 단가 · 보관 포함'],['재고 부족',fmt(low.length),'개','alert','안전재고 미달 및 품절'],['미입고 발주',fmt(orders.filter(o=>o.status==='발주완료').length),'건','orders','입고 대기 중']];
    content=<><PageHead title="대시보드" sub="오늘의 재고 현황과 업무 흐름을 한눈에 확인하세요."><Button primary onClick={()=>openMove('입고')} disabled={status!=='ready'||!activeItems.length}><Icon name="plus"/> 입고 등록</Button><Button onClick={()=>openMove('출고')} disabled={status!=='ready'||!activeItems.length}>출고 등록</Button></PageHead>{connection}<div className="kpis">{kpis.map(([label,value,unit,icon,sub],i)=><div className="card kpi" key={label}><div className="kpi-top">{label}<span className={'kpi-icon '+(icon==='alert'?'warn':'')}><Icon name={icon}/></span></div><div className="kpi-value">{status!=='ready'?'—':value}<small>{status==='ready'?unit:''}</small></div><div className="muted">{sub}</div></div>)}</div><div className="grid2">{status==='ready'?<section className="card"><div className="card-head"><div><h2>최근 7일 입출고 현황</h2><div className="muted">수량 합계 · 단위 혼합</div></div><div className="legend"><span><i className="dot" style={{background:'#416ad8'}}/>입고</span><span><i className="dot" style={{background:'#a9c0ed'}}/>출고</span></div></div><div className="chart"><div className="chart-axis">{[max,max*.75,max*.5,max*.25,0].map(x=><span key={x}>{fmt(x)}</span>)}</div><div className="chart-body">{series.map(x=><div key={x.date} className="bar-group"><div className="bars"><div className="bar" title={'입고 '+fmt(x.in)} style={{height:100*x.in/max+'%'}}/><div className="bar out" title={'출고 '+fmt(x.out)} style={{height:100*x.out/max+'%'}}/></div><div className="bar-label">{x.date.slice(5).replace('-','.')}</div></div>)}</div></div></section>:<section className="card"><CardHead title="최근 7일 입출고 현황"/><div className="empty">연결 확인 후 표시됩니다.</div></section>}<section className="card"><CardHead title="재고 부족 알림"><Link onClick={()=>nav('items','부족')}>전체 보기</Link></CardHead><div className="list">{status!=='ready'?<div className="empty">연결 확인 후 표시됩니다.</div>:low.length?low.slice(0,4).map(p=><div key={p.id} className="list-row"><div><b>{p.name}</b><div className="muted">{p.id} · 안전재고 {fmt(p.min)}{p.unit}</div></div><div style={{textAlign:'right'}}><StockStatus p={p}/><div className="muted">현재 {fmt(p.stock)}{p.unit}</div></div></div>):<div className="empty">부족 품목이 없습니다.</div>}</div></section></div><section className="card"><CardHead title="최근 입출고 내역"><Link onClick={()=>nav('moves')}>전체 보기</Link></CardHead>{status==='ready'?<MovementTable data={inventory} rows={moves.slice(0,5)}/>:<div className="empty">연결 확인 후 표시됩니다.</div>}</section></>;
  }else if(page==='items'){
    content=<><PageHead title="품목 관리" sub="품목을 등록·수정하고 사용하지 않는 품목은 보관할 수 있습니다. 보관 품목은 왼쪽 보관함에서 복원하세요."><Button primary onClick={()=>openItem()} disabled={status!=='ready'}><Icon name="plus"/> 품목 등록</Button><Button disabled={status!=='ready'} onClick={()=>setShowCatalog(v=>!v)}>공공데이터 검색</Button><Button onClick={()=>{setArchiveTab('items');nav('archive')}}>보관함 ({items.filter(p=>p.archivedAt).length})</Button></PageHead>{connection}{showCatalog&&status==='ready'&&<CatalogSearch onSelect={x=>openItem(null,x)}/>}<section className="card"><div className="filter"><input placeholder="품목명, 코드, 바코드 검색" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}>{['전체','부족',...new Set(activeItems.map(x=>x.category))].map(c=><option key={c}>{c}</option>)}</select></div>{status==='ready'?<><Table headers={['품목코드','품목명','분류','현재 재고','안전재고','단가','보관위치','상태','관리']} rows={rows.map(p=>[p.id,<><strong>{p.name}</strong>{p.dataSource&&p.dataSource!=='직접 등록'&&<div className="muted">{p.dataSource==='KORAIL_DISTRIBUTION_20260928'?'코레일유통':p.dataSource==='PPS'?'조달청':p.dataSource}</div>}</>,p.category,fmt(p.stock)+' '+p.unit,fmt(p.min),money(p.cost),p.location,p.archivedAt?<Tag color="gray">보관</Tag>:<StockStatus p={p}/>,p.archivedAt?<Link onClick={()=>openItemRestore(p)}>복원</Link>:<><Link onClick={()=>openItem(p)}>수정</Link><Link onClick={()=>openDelete(p)}>{hasItemHistory(inventory,p)?'보관':'삭제'}</Link></>])}/><div className="table-foot">총 {rows.length}개 품목</div></>:<div className="empty">{status==='loading'?'품목을 불러오는 중입니다.':'연결 오류 · 새로고침으로 다시 시도하세요.'}</div>}</section></>;
  }else if(page==='moves'){
    const visible=moves.filter(m=>(filter==='전체'||m.type===filter)&&[m.item,items.find(p=>p.id===m.item)?.name,partners.find(p=>p.id===m.partner)?.name,m.memo].some(x=>String(x||'').toLowerCase().includes(query.toLowerCase())));
    content=<><PageHead title="입출고 관리" sub="입고와 출고를 기록하면 Google Sheets 재고가 함께 변경됩니다."><Button primary onClick={()=>openMove('입고')} disabled={status!=='ready'||!activeItems.length}><Icon name="plus"/> 입고 등록</Button><Button onClick={()=>openMove('출고')} disabled={status!=='ready'||!activeItems.length}>출고 등록</Button></PageHead>{connection}<section className="card"><div className="filter"><input placeholder="품목명, 거래처 검색" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}>{['전체','입고','출고'].map(c=><option key={c}>{c}</option>)}</select></div>{status==='ready'?<><MovementTable data={inventory} rows={visible}/><div className="table-foot">총 {visible.length}건</div></>:<div className="empty">연결 확인 후 표시됩니다.</div>}</section></>;
  }else if(page==='partners'){
    const visible=partners.filter(p=>(filter==='전체'||p.type===filter)&&[p.id,p.name,p.businessNumber,p.representative,p.phone].some(x=>String(x||'').toLowerCase().includes(query.toLowerCase())));
    content=<><PageHead title="거래처 관리" sub="매입·매출 거래처와 연락처를 관리하세요."><Button primary onClick={()=>openPartner()} disabled={status!=='ready'}><Icon name="plus"/> 거래처 등록</Button></PageHead>{connection}<section className="card"><div className="filter"><input placeholder="거래처명, 코드, 사업자번호 검색" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}>{['전체','매입','매출','매입·매출'].map(c=><option key={c}>{c}</option>)}</select></div>{status==='ready'?<><Table headers={['코드','거래처명','사업자번호','구분','대표자','연락처','사업자 상태','관리']} rows={visible.map(p=>[p.id,<strong>{p.name}</strong>,p.businessNumber||'—',<Tag>{p.type}</Tag>,p.representative||'—',p.phone||'—',<Tag color="gray">{p.businessStatus||'미확인'}</Tag>,<><Link onClick={()=>openPartner(p)}>수정</Link>{p.businessNumber&&<Link onClick={()=>openPartnerStatus(p)}>상태 조회</Link>}<Link onClick={()=>openPartnerDelete(p)}>삭제</Link></>])}/><div className="table-foot">총 {visible.length}개 거래처</div></>:<div className="empty">연결 확인 후 표시됩니다.</div>}</section></>;
  }else if(page==='orders'){
    const visible=orders.filter(o=>(filter==='전체'||o.status===filter)&&[o.id,items.find(p=>p.id===o.item)?.name,partners.find(p=>p.id===o.partner)?.name].some(x=>String(x||'').toLowerCase().includes(query.toLowerCase())));
    content=<><PageHead title="발주 관리" sub="구매 발주를 등록하고 실제 입고 완료 시 재고에 반영하세요."><Button primary onClick={openOrder} disabled={status!=='ready'}><Icon name="plus"/> 발주 등록</Button></PageHead>{connection}<section className="card"><div className="filter"><input placeholder="발주번호, 품목명, 거래처 검색" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}>{['전체','발주완료','입고완료','취소'].map(c=><option key={c}>{c}</option>)}</select></div>{status==='ready'?<><Table headers={['발주번호','발주일','거래처','품목','수량','단가','발주금액','상태','관리']} rows={visible.map(o=>[o.id,o.date,partners.find(p=>p.id===o.partner)?.name||o.partner,items.find(p=>p.id===o.item)?.name||o.item,fmt(o.qty),money(o.unitPrice),money(o.qty*o.unitPrice),<Tag color={o.status==='입고완료'?'green':o.status==='취소'?'gray':'orange'}>{o.status}</Tag>,o.status==='발주완료'?<><Link onClick={()=>openOrderAction(o,true)}>입고 처리</Link><Link onClick={()=>openOrderAction(o,false)}>취소</Link></>:<span className="muted">처리 완료</span>])}/><div className="table-foot">총 {visible.length}건 · 발주금액 합계(취소 제외) {money(visible.filter(o=>o.status!=='취소').reduce((sum,o)=>sum+o.qty*o.unitPrice,0))}</div></>:<div className="empty">연결 확인 후 표시됩니다.</div>}</section></>;
  }else if(page==='bom'){
    content=<><PageHead title={industry==='food'?'레시피 · 생산관리':names.bom} sub="완제품별 소요 자재를 등록하고 생산 시 재고를 자동으로 반영하세요."><Button primary onClick={()=>openBom()} disabled={status!=='ready'}><Icon name="plus"/> BOM 등록</Button><Button onClick={()=>openProduction()} disabled={status!=='ready'||!activeBoms.length}>생산 등록</Button></PageHead>{connection}<section className="card" style={{marginBottom:20}}><CardHead title="자재명세서 (BOM)"><Button onClick={()=>{setArchiveTab('boms');nav('archive')}}>보관 BOM ({boms.filter(b=>b.archivedAt).length})</Button></CardHead>{status==='ready'?<Table headers={['BOM 코드','생산 품목','소요 자재 (완제품 1단위 기준)','등록일','관리']} rows={boms.filter(b=>filter==='보관'?!!b.archivedAt:!b.archivedAt).map(b=>[b.id,<strong>{items.find(i=>i.id===b.product)?.name||b.product}</strong>,b.parts.map(p=><div key={p.item}>{items.find(i=>i.id===p.item)?.name||p.item} {fmt(p.qty)} {items.find(i=>i.id===p.item)?.unit}</div>),b.createdAt,b.archivedAt?<Link onClick={()=>openBomRestore(b)}>복원</Link>:<><Link onClick={()=>openProduction(b)}>생산</Link><Link onClick={()=>openBom(b)}>수정</Link><Link onClick={()=>openBomDelete(b)}>{production.some(p=>p.bom===b.id)?'보관':'삭제'}</Link>{production.some(p=>p.bom===b.id)&&<span className="muted"> · 생산 이력 있음</span>}</>])}/>:<div className="empty">연결 확인 후 표시됩니다.</div>}</section><section className="card"><CardHead title="생산 이력"/>{status==='ready'?<Table headers={['생산일','생산번호','BOM 코드','완제품','생산수량','상태']} rows={production.map(p=>[p.date,p.id,p.bom,items.find(i=>i.id===p.product)?.name||p.product,fmt(p.qty)+' '+(items.find(i=>i.id===p.product)?.unit||''),<Tag color="green">{p.status}</Tag>])}/>:<div className="empty">연결 확인 후 표시됩니다.</div>}</section></>;
  }else if(page==='import'){
    content=<><PageHead title="엑셀 가져오기" sub="파일을 직접 선택하여 신규 품목을 일괄 등록하세요."/>{connection}{status==='ready'&&<ImportPanel items={items} onSaved={async()=>{setMessage('품목 일괄 등록 완료');await refresh()}}/>}</>;
  }else if(page==='archive'){
    content=<><PageHead title="보관함" sub="사용하지 않는 품목 및 BOM을 한곳에서 관리하세요."/>{connection}{status==='ready'&&<ArchivePanel items={items} boms={boms} tab={archiveTab} onTab={setArchiveTab} onItems={()=>nav('items')} onBoms={industries[industry].bom?()=>nav('bom'):null} onItemRestore={openItemRestore} onBomRestore={openBomRestore}/>}</>;
  }else if(page==='reports'){
    content=<><PageHead title="재고 보고서" sub="재고 자산, 부족 수량 및 기간별 입출고를 확인하고 내려받으세요."/>{connection}{status==='ready'&&<ReportsPanel data={inventory} onNav={nav}/>}</>;
  }else if(page==='settings'){
    content=<><PageHead title="환경 설정" sub="Google Sheets 연결 상태를 확인하고 사업장을 설정하세요."/>{connection}{settings?<SettingsPanel key={JSON.stringify(settings)} initial={settings} onSaved={settingsSaved}/>:<section className="card section"><p className="err">{settingsError||'설정 로딩 중…'}</p><Button onClick={loadSettings}>설정 다시 조회</Button></section>}<section className="card section"><h3>데이터 저장 방식</h3><p>Google Sheets · ITEMS / MOVEMENTS / PARTNERS / ORDERS / BOM / BOM_DETAIL / PRODUCTION</p><p className="sub">품목 관리, 입출고, 거래처, 발주, BOM 및 생산 처리를 지원합니다. 가상 데이터는 별도의 체험 모드에서만 사용합니다.</p><Button onClick={onSwitch}>사용 안내 · 가상 실습</Button></section></>;
  }else{
    content=<><PageHead title={page==='bom'&&industry==='food'?'레시피 · 생산관리':names[page]} sub="Google Sheets 연결 준비 중"/><section className="card section"><p>이 메뉴의 실제 데이터 연동은 다음 단계에서 진행합니다. 기존 기능은 가상 데이터 체험 모드에서 별도로 사용할 수 있습니다.</p><Button onClick={onSwitch}>체험 모드에서 확인</Button></section></>;
  }
  return <><aside id="sidebar" className={menu?'open':''}><div className="brand"><div className="logo">F</div><div>FLOW ERP<small>INVENTORY MANAGEMENT</small></div></div><div className="workspace"><label htmlFor="industry">사업장 업종</label><select id="industry" value={industry} disabled={!settings||settingBusy} onChange={e=>changeLiveIndustry(e.target.value)}>{Object.entries(industries).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}</select></div><button className="nav sidebar-training" onClick={onSwitch}><Icon name="training"/> 사용 안내</button><div className="nav-caption">업무 공간</div>{navButton('dashboard')}<div className="nav-caption">재고 · 구매</div>{['items','moves','orders','partners'].map(navButton)}{industries[industry].bom&&<><div className="nav-caption">생산</div>{navButton('bom')}</>}<div className="nav-caption">데이터 · 설정</div>{navButton('archive')}{navButton('reports')}{navButton('import')}{navButton('settings')}<div className="sidefoot"><b>FLOW ERP</b><br/>V8.1 · Google Sheets</div></aside>{menu&&<button className="sidebar-overlay" aria-label="메뉴 닫기" onClick={()=>setMenu(false)}/>}<main><header><div className="actions"><button className="btn menu-toggle" onClick={()=>setMenu(!menu)} aria-label="메뉴"><Icon name="menu"/></button><div className="crumb">업무 공간 / <b>{names[page]}</b></div></div><div className="header-right"><Button onClick={onSwitch}>사용 안내 · 가상 실습</Button>{onLogout&&<Button onClick={onLogout}>로그아웃</Button>}<Tag color={status==='ready'?'green':'orange'}>{status==='ready'?'Sheets 연결됨':status==='loading'?'연결 중':'연결 오류'}</Tag><span className="date">{today()}</span><div className="avatar">관</div><span className="username">관리자</span></div></header><div id="content">{content}</div></main>{model&&<Modal model={model} close={()=>setModel(null)}/>}<div id="toast" style={{display:message?'block':'none'}} role="status">{message}</div></>;
}

export default function App(){
  const hosted=import.meta.env.PROD;
  const [mode,setMode]=useState(hosted?'demo':'sheets');
  useEffect(()=>{function expired(){if(hosted)setMode('login')}window.addEventListener('flow-session-expired',expired);return()=>window.removeEventListener('flow-session-expired',expired)},[hosted]);
  async function enterLive(){if(!hosted){setMode('sheets');return}try{const r=await fetch('/api/session',{cache:'no-store'});const v=await r.json();setMode(v.authenticated?'sheets':'login')}catch{setMode('login')}}
  async function logout(){try{const r=await fetch('/api/session',{method:'DELETE'});if(!r.ok)throw Error('로그아웃 실패');setMode('demo')}catch{window.alert('로그아웃하지 못했습니다. 다시 시도하세요.');}}
  if(mode==='login')return <HostedLogin onSuccess={()=>setMode('sheets')} onDemo={()=>setMode('demo')}/>;
  return mode==='sheets'?<LiveApp onSwitch={()=>setMode('demo')} onLogout={hosted?logout:null}/>:<DemoApp onSwitch={enterLive} hosted={hosted}/>;
}
