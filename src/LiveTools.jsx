import {useState,useRef} from 'react';
import {searchCatalog,importItems,saveSettings,listPublicIndustries} from './api';
import {readRows,mapRows,downloadCSV,liveColumns} from './import';
import {industries} from './store';

export function CatalogSearch({onSelect}){
  const [source,setSource]=useState('catalog'),[query,setQuery]=useState(''),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const last=useRef('');
  async function load(page=1){
    if(!query.trim()||busy)return;setBusy(true);setError('');setResult(null);
    try{const q=page===1?query.trim():last.current;const r=await searchCatalog(q,page,source);last.current=q;setResult(r)}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section className="card section tool-panel"><h3>공공데이터 품목 검색</h3><p className="muted">{source==='pps'?'조달청 물품목록 참고 정보입니다. 재고·매입가·단위는 사업장 기준으로 직접 입력하세요.':'참고 상품 정보입니다. 재고·금액은 등록 시 직접 입력합니다.'}</p>
    <div className="filter tool-filter"><select aria-label="데이터 출처" value={source} disabled={busy} onChange={e=>{setSource(e.target.value);setResult(null);setError('')}}><option value="catalog">코레일유통 상품 카탈로그</option><option value="pps">조달청 물품 목록</option></select><input aria-label="공공상품 검색어" placeholder={source==='pps'?'한글 품목명, 물품식별번호(8자리)':'상품명, 코드 또는 바코드'} value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setResult(null)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();load()}}}/><button className="btn primary" disabled={busy||!query.trim()} onClick={()=>load()}>{busy?'검색 중…':'검색'}</button></div>
    {error&&<p className="err" role="alert">{error}</p>}
    {result&&<><p className="muted">검색 결과 {result.total.toLocaleString()}건 · {result.page}페이지</p><div className="table-wrap"><table className="table"><thead><tr>{['품목코드','품목명','규격','바코드','등록'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{result.items.map((x,i)=><tr key={x.id+'-'+i}><td>{x.id}</td><td>{x.name}</td><td>{x.specification||'—'}</td><td>{x.barcode||'—'}</td><td><button className="link" onClick={()=>onSelect(x)}>선택 등록</button></td></tr>)}{!result.items.length&&<tr><td colSpan="5" className="empty">검색 결과가 없습니다.</td></tr>}</tbody></table></div><div className="actions tool-pages"><button className="btn" disabled={result.page===1||busy} onClick={()=>load(result.page-1)}>이전</button><button className="btn" disabled={result.page*result.size>=result.total||busy} onClick={()=>load(result.page+1)}>다음</button></div></>}
  </section>
}
const numeric=['stock','min','cost','salePrice'];
const labels={id:'품목코드',name:'품목명',stock:'현재재고',min:'안전재고',cost:'단가',salePrice:'판매단가'};
export function validateImport(rows,existing){
  const seen=new Set(existing.map(x=>String(x.id)));
  return rows.map((r,i)=>{
    const item={...r,id:String(r.id||'').trim(),name:String(r.name||'').trim(),category:String(r.category||'상품').trim(),unit:String(r.unit||'개').trim()};
    const errors=[];
    if(!item.id||!item.name)errors.push('코드·품목명 필수');
    if(seen.has(item.id))errors.push('품목코드 중복');
    seen.add(item.id);
    for(const [k,v] of Object.entries(item))if(String(v).trim().startsWith('='))errors.push('수식 입력 불가: '+(labels[k]||k));
    for(const k of numeric){const n=Number(item[k]||0);if(!Number.isFinite(n)||n<0||n>1e12)errors.push((labels[k]||k)+' 숫자 확인');item[k]=n}
    for(const [k,max] of Object.entries({id:100,name:200,category:100,unit:30,barcode:100,specification:200,location:200}))if(String(item[k]||'').length>max)errors.push((labels[k]||k)+' 길이 초과');
    return {row:r._row||i+2,item,errors};
  });
}
export function ImportPanel({items,onSaved}){
  const [rows,setRows]=useState([]),[fileName,setFileName]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState('');
  const preview=validateImport(rows,items),invalid=preview.filter(x=>x.errors.length).length;
  async function choose(file){
    if(!file)return;setRows([]);setError('');setDone('');setFileName(file.name);setBusy(true);
    try{const mapped=mapRows(await readRows(file));if(!mapped.length||mapped.length>200)throw Error('한 번에 1~200개 품목을 가져오세요.');setRows(mapped)}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  async function submit(){
    if(busy||invalid||!preview.length)return;
    if(!window.confirm(preview.length+'개 신규 품목을 등록할까요? 기존 품목은 덮어쓰지 않습니다.'))return;
    setBusy(true);setError('');
    try{const r=await importItems(preview.map(x=>x.item));if(r.errors?.length)throw Error(r.errors.map(x=>'행 '+(preview[x.row-2]?.row||x.row)+': '+x.message).join(' / '));setDone(r.count+'개 품목 등록 완료');setRows([]);await onSaved()}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section className="card section tool-panel"><h3>PC 파일 직접 가져오기</h3><p>Excel(.xlsx) 첫 번째 시트 또는 UTF-8/CP949 CSV · 최대 200행 · 10MB 이하</p><p className="muted">템플릿의 한글/영문 헤더를 자동 매핑합니다. 품목코드와 품목명은 필수입니다. 중복·오류가 있으면 전체 등록하지 않습니다. 바코드·코드는 Excel에서 텍스트 형식으로 저장하세요.</p><div className="actions tool-filter"><button className="btn" onClick={()=>downloadCSV('FLOW_ERP_품목템플릿.csv',[liveColumns,['SAMPLE-001','예시 품목','상품','개',0,10,1000,'A-01','','','']])}>CSV 양식 다운로드</button><input type="file" aria-label="Excel CSV 파일 선택" accept=".xlsx,.csv,.tsv" disabled={busy} onChange={e=>{choose(e.target.files[0]);e.target.value=''}}/></div>
    {fileName&&<p className="muted">{fileName}</p>}{error&&<p className="err" role="alert">{error}</p>}{done&&<p className="positive" role="status">{done}</p>}
    {preview.length>0&&<><p>전체 {preview.length}행 · 정상 {preview.length-invalid}행 · 오류 {invalid}행</p><div className="table-wrap"><table className="table"><thead><tr>{['행','코드','이름','초기재고','매입가','검사'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{preview.map(({row,item,errors})=><tr key={row}><td>{row}</td><td>{item.id}</td><td>{item.name}</td><td>{item.stock}</td><td>{item.cost}</td><td className={errors.length?'err':'positive'}>{errors.join(' / ')||'정상'}</td></tr>)}</tbody></table></div><button className="btn primary" disabled={busy||!!invalid} onClick={submit}>{busy?'등록 중…':preview.length+'개 품목 등록'}</button></>}
  </section>
}
export function SettingsPanel({initial,onSaved}){
  const [data,setData]=useState(initial),[list,setList]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const change=(k,v)=>setData(old=>({...old,[k]:v}));
  async function lookup(){setBusy(true);setError('');try{setList(await listPublicIndustries())}catch(e){setError(e.message)}finally{setBusy(false)}}
  async function submit(e){e.preventDefault();setBusy(true);setError('');try{onSaved(await saveSettings(data))}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <section className="card section tool-panel"><h3>사업장 및 업종 설정</h3><form onSubmit={submit}><div className="form-grid"><label className="field"><span>사업장명</span><input required maxLength={200} value={data.businessName} onChange={e=>change('businessName',e.target.value)}/></label><label className="field"><span>ERP 메뉴 업종</span><select value={data.industry} onChange={e=>change('industry',e.target.value)}>{Object.entries(industries).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}</select></label><label className="field"><span>공공 업종코드 (선택)</span><input value={data.industryCode} onChange={e=>change('industryCode',e.target.value)}/></label><label className="field"><span>공공 업종명 (선택)</span><input value={data.industryName} onChange={e=>change('industryName',e.target.value)}/></label></div><div className="actions tool-filter"><button className="btn" type="button" disabled={busy} onClick={lookup}>소진공 업종 조회</button>{list.length>0&&<select aria-label="공공 업종 선택" onChange={e=>{const x=list.find(i=>i.code===e.target.value);if(x)setData(old=>({...old,industryCode:x.code,industryName:x.name,industry:/음식|외식/.test(x.name)?'food':/제조/.test(x.name)?'manufacturing':/소매|도매|유통/.test(x.name)?'retail':'service'}))}} defaultValue=""><option value="">공공 업종 선택</option>{list.map(x=><option value={x.code} key={x.code}>{x.name} ({x.code})</option>)}</select>}<button className="btn primary" disabled={busy}>{busy?'처리 중…':'설정 저장'}</button></div><p className="muted">공공 업종은 참고 분류입니다. ERP 메뉴 업종은 직접 변경할 수 있습니다. 기존 거래 이력은 삭제되지 않습니다.</p>{error&&<p className="err" role="alert">{error}</p>}</form></section>
}
