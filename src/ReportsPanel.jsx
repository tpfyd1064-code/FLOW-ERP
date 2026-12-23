import {useState,useMemo} from 'react';
import {today} from './store';
import {downloadCSV} from './import';
import {buildInventoryReport,filterMovements,summarizeMovements} from './reports';
const fmt=x=>Number(x||0).toLocaleString('ko-KR',{maximumFractionDigits:6});
const dateStart=()=>today().slice(0,7)+'-01';
const badge=s=>s==='정상'||s==='입고'?'green':s==='품절'?'red':s==='보관'||s==='출고'?'gray':'orange';
function ReportTable({headers,rows}) {
  const [page,setPage]=useState(0),[size,setSize]=useState(25);
  const last=Math.max(0,Math.ceil(rows.length/size)-1),current=Math.min(page,last);
  return <><div className="table-wrap"><table className="table"><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.slice(current*size,(current+1)*size).map((r,i)=><tr key={current*size+i}>{r.map((cell,j)=><td key={j}>{cell}</td>)}</tr>):<tr><td className="empty" colSpan={headers.length}>조건에 해당하는 데이터가 없습니다.</td></tr>}</tbody></table></div><div className="report-pagination"><span>총 {fmt(rows.length)}건</span><label>페이지당 <select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0)}}><option>25</option><option>50</option><option>100</option></select></label><button className="btn" disabled={current===0} onClick={()=>setPage(current-1)}>이전</button><span>{current+1} / {last+1}</span><button className="btn" disabled={current===last} onClick={()=>setPage(current+1)}>다음</button></div></>;
}
export default function ReportsPanel({data,demo=false,onNav}){
  const [tab,setTab]=useState('inventory'),[query,setQuery]=useState(''),[scope,setScope]=useState('전체'),[from,setFrom]=useState(dateStart),[to,setTo]=useState(today),[type,setType]=useState('전체'),[itemId,setItemId]=useState('');
  const inventory=useMemo(()=>buildInventoryReport(data),[data]);
  const byItem=new Map(data.items.map(p=>[p.id,p])),byPartner=new Map(data.partners.map(p=>[p.id,p.name]));
  const active=inventory.filter(p=>!p.archivedAt),low=active.filter(p=>p.status==='품절'||p.status==='재고 부족'),suggested=low.filter(p=>p.suggested>0);
  const invalid=!!(from&&to&&from>to);
  const movements=invalid?[]:filterMovements(data.moves,{from,to,type,itemId});
  const counts=summarizeMovements(movements);
  const available=tab==='reorder'?low:inventory;
  const visible=available.filter(p=>(tab==='reorder'||scope==='전체'||(scope==='사용 중'?!p.archivedAt:scope==='보관'?!!p.archivedAt:p.status===scope))&&[p.id,p.name,p.category,p.location].some(x=>String(x??'').toLowerCase().includes(query.toLowerCase())));
  const isMove=tab==='movements', isReorder=tab==='reorder';
  const headers=isMove?['일자','구분','품목코드','품목명','수량','단위','거래처','비고']:['품목코드','품목명','분류','단위','현재재고','안전재고','미입고 수량',...(isReorder?['부족 수량','추가 발주 권장량']:['매입 단가','재고 평가액','보관위치']),'상태'];
  const rawRows=isMove?movements.map(m=>[m.date,m.type,m.item,byItem.get(m.item)?.name||m.item,m.qty,byItem.get(m.item)?.unit||'',byPartner.get(m.partner)||m.partner||'',m.memo||'']):visible.map(p=>[p.id,p.name,p.category,p.unit,p.stock,p.min,p.incoming,...(isReorder?[p.shortage,p.suggested]:[p.cost,p.asset,p.location]),p.status]);
  const displayRows=rawRows.map(r=>r.map((x,i)=>(isMove?i===1:i===r.length-1)?<span key={i} className={'pill '+badge(x)}>{x}</span>:typeof x==='number'?fmt(x):x));
  const kpis=isMove?[['조회 거래',movements.length+'건','선택 기간 및 필터 기준'],['입고 기록',counts.inbound+'건','입고 처리 건수'],['출고 기록',counts.outbound+'건','출고 처리 건수']]:[['재고 평가액',fmt(inventory.reduce((v,p)=>v+p.asset,0))+'원','매입 단가 × 현재 재고 · 보관 포함'],['부족 및 품절',low.length+'개','사용 중 품목 기준'],['추가 발주 검토',suggested.length+'개','안전재고 대비 미입고 수량 반영']];
  function exportReport(){downloadCSV('FLOW_'+(demo?'DEMO_':'')+tab+'_'+today()+'.csv',[headers,...rawRows]);}
  return <div className="reports">
    <div className="notice">{demo?'체험용 가상 데이터 기준 · 브라우저 저장소':'Google Sheets 조회 데이터 기준 · 실제 재고 데이터를 변경하지 않습니다.'}</div>
    <div className="tabs report-tabs" role="group" aria-label="보고서 유형">{[['inventory','재고 현황'],['reorder','부족 재고 · 발주 제안'],['movements','입출고 기간 조회']].map(([key,label])=><button data-tour={'report-'+key} key={key} className={'tab '+(tab===key?'active':'')} aria-pressed={tab===key} onClick={()=>{setTab(key);setQuery('');setScope('전체')}}>{label}</button>)}</div>
    <div className="kpis report-kpis">{kpis.map(([label,value,sub])=><div className="card kpi" key={label}><div className="kpi-top">{label}</div><div className="kpi-value">{value}</div><div className="muted">{sub}</div></div>)}</div>
    <section className="card">
      <div className="card-head"><h2>{isMove?'기간별 입출고 내역':isReorder?'부족 재고 및 구매 검토':'재고 평가 내역'}</h2><button data-tour="report-download" className="btn primary" disabled={invalid&&isMove||!rawRows.length} onClick={exportReport}>CSV 다운로드</button></div>
      <div className="filter report-filter">{isMove?<><label>시작일<input aria-label="조회 시작일" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>종료일<input aria-label="조회 종료일" type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>구분<select value={type} onChange={e=>setType(e.target.value)}>{['전체','입고','출고'].map(s=><option key={s}>{s}</option>)}</select></label><label>품목<select value={itemId} onChange={e=>setItemId(e.target.value)}><option value="">전체 품목</option>{data.items.map(p=><option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}</select></label><button className="btn" onClick={()=>{setFrom('');setTo('');setType('전체');setItemId('')}}>전체 기간</button></>:<><input aria-label="보고서 품목 검색" placeholder="품목명, 코드, 분류, 위치 검색" value={query} onChange={e=>setQuery(e.target.value)}/>{!isReorder&&<select aria-label="재고 상태 필터" value={scope} onChange={e=>setScope(e.target.value)}>{['전체','사용 중','정상','재고 부족','품절','보관'].map(s=><option key={s}>{s}</option>)}</select>}</>}</div>
      {isMove&&invalid?<div className="err report-note" role="alert">시작일이 종료일보다 늦습니다.</div>:<ReportTable key={JSON.stringify([tab,query,scope,from,to,type,itemId])} headers={headers} rows={displayRows}/>}
      <div className="report-note muted">{isReorder?'추가 발주 권장량 = 최대(안전재고 − 현재재고 − 미입고 발주량, 0). 자동 발주되지 않으며 실제 수요와 납기를 검토한 후 발주하세요.':isMove?'수량 단위가 다른 품목은 합산하지 않습니다. CSV는 조회 조건의 전체 결과를 내보냅니다.':'재고 평가액은 매입 단가 기준 추정치이며 회계 결산 금액이 아닙니다. CSV는 검색 및 상태 필터의 전체 결과를 내보냅니다.'}</div>
      {isReorder&&<div className="report-note"><button className="btn" onClick={()=>onNav('orders')}>발주 관리로 이동</button></div>}
    </section>
  </div>;
}
