// Read-only reporting: use the same snapshot as the operational screens.
const n=x=>Number.isFinite(Number(x))?Number(x):0;
const round=x=>Math.round(x*1e6)/1e6;
export function buildInventoryReport(data){
  const pending=new Map();
  for(const o of data.orders||[])if(o.status==='발주완료')pending.set(o.item,(pending.get(o.item)||0)+n(o.qty));
  return (data.items||[]).map(p=>{
    const stock=n(p.stock),min=n(p.min),incoming=round(pending.get(p.id)||0);
    return {...p,stock,min,incoming,asset:round(stock*n(p.cost)),shortage:round(Math.max(0,min-stock)),suggested:p.archivedAt?0:round(Math.max(0,min-stock-incoming)),status:p.archivedAt?'보관':stock===0?'품절':stock<min?'재고 부족':'정상'};
  });
}
export function filterMovements(moves,{from='',to='',type='전체',itemId=''}={}){
  return (moves||[]).filter(m=>(!from||m.date>=from)&&(!to||m.date<=to)&&(type==='전체'||m.type===type)&&(!itemId||m.item===itemId)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
export function summarizeMovements(moves){
  const result={inbound:0,outbound:0};
  for(const m of moves){if(m.type==='입고')result.inbound++;else if(m.type==='출고')result.outbound++;}
  return result;
}
