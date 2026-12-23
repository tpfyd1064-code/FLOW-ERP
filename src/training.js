// Training progress is based on successful local business actions, never on live data.
export const lessons=[
  {id:'item',page:'items',title:'품목 등록',task:'품목 등록 버튼을 누르고 새 품목코드(예: EDU-001), 품목명, 초기 재고 0과 안전재고 5를 입력한 뒤 저장하세요.',why:'품목은 모든 재고 업무의 시작입니다.'},
  {id:'partner',page:'partners',title:'거래처 등록',task:'거래처 등록을 눌러 가상의 매입 거래처를 추가하세요.',why:'발주와 입출고의 거래 상대를 관리합니다.'},
  {id:'in',page:'moves',title:'입고 처리',task:'입고 등록에서 품목을 선택하고 수량 10을 입력해 등록하세요. 품목 관리에서 증가한 재고를 확인할 수 있습니다.',why:'입고 기록으로 재고 수량이 증가합니다.'},
  {id:'out',page:'moves',title:'출고 처리',task:'출고 등록에서 재고가 있는 품목을 선택하고 수량 2를 등록하세요. 보유량보다 많이 출고하면 거절됩니다.',why:'출고 기록으로 재고 수량이 감소합니다.'},
  {id:'order',page:'orders',title:'발주 등록',task:'발주 등록에서 매입 거래처, 품목, 수량을 입력해 저장하세요. 발주만으로는 재고가 늘지 않습니다.',why:'구매가 필요한 품목을 미리 주문합니다.'},
  {id:'receive',page:'orders',title:'발주 입고 완료',task:'발주완료 상태의 주문에서 입고 처리를 누르고 확인하세요. 상태와 재고가 함께 바뀝니다.',why:'실제 물건이 도착할 때 재고를 반영합니다.'},
  {id:'production',page:'bom',title:'BOM 생산 실습',task:'제조·가공 업종에서 기존 드립백 커피 BOM의 생산 버튼을 누르고 수량 1을 처리하세요. 재료는 줄고 완제품은 늘어납니다.',why:'자재명세서로 원재료 소요량을 자동 계산합니다.'},
  {id:'archive',page:'items',title:'품목 보관',task:'재고가 있는 품목에서 보관을 선택하고 확인하세요. 삭제하지 않고 재고와 업무 이력을 유지합니다.',why:'사용하지 않는 품목을 일반 목록에서 제외합니다.'},
  {id:'restore',page:'archive',title:'보관 품목 복원',task:'보관함의 보관 품목에서 복원 버튼을 누르고 확인하세요. 품목 관리에서 다시 사용할 수 있습니다.',why:'과거 정보를 유지하고 필요할 때 복원합니다.'},
  {id:'import',page:'import',title:'엑셀·CSV 일괄 등록',task:'양식 다운로드를 눌러 CSV를 저장하고 파일 선택에서 파일을 가져오세요. 미리보기 및 중복 검사 후 검증된 품목 등록을 누르세요.',why:'여러 품목을 한 번에 등록합니다.'},
  {id:'report',page:'reports',title:'재고 보고서 확인',task:'재고 현황, 부족 재고·발주 제안, 입출고 기간 조회 탭을 살펴보고 CSV 다운로드를 시도한 후 실습 확인을 누르세요.',why:'재고 평가와 구매 계획을 한 화면에서 확인합니다.',manual:true},
];
const newRecords=(before,after,key)=>{const ids=new Set((before[key]||[]).map(x=>x.id));return (after[key]||[]).filter(x=>!ids.has(x.id))};
export function completedActions(before,after,kind){
 const actions=[];
 if(newRecords(before,after,'items').length)actions.push(kind==='import'?'import':'item');
 if(newRecords(before,after,'partners').length)actions.push('partner');
 if(newRecords(before,after,'orders').length)actions.push('order');
 if(kind==='movement')for(const m of newRecords(before,after,'moves'))actions.push(m.type==='입고'?'in':'out');
 const oldOrders=new Map(before.orders.map(o=>[o.id,o]));
 if(after.orders.some(o=>o.status==='입고완료'&&oldOrders.get(o.id)?.status==='발주완료'))actions.push('receive');
 if(newRecords(before,after,'production').length)actions.push('production');
 const oldItems=new Map(before.items.map(p=>[p.id,p]));
 if(after.items.some(p=>p.archivedAt&&oldItems.has(p.id)&&!oldItems.get(p.id).archivedAt))actions.push('archive');
 if(after.items.some(p=>!p.archivedAt&&oldItems.get(p.id)?.archivedAt))actions.push('restore');
 return [...new Set([...(before.training||[]),...actions])];
}

export const units=[
 {id:'items',title:'품목 등록',description:'재고 관리의 기준이 되는 품목을 등록합니다.',actions:['item']},
 {id:'partners',title:'거래처 등록',description:'매입·매출 거래처를 등록합니다.',actions:['partner']},
 {id:'movements',title:'입고 · 출고 처리',description:'입출고에 따른 재고 수량 변화를 확인합니다.',actions:['in','out']},
 {id:'orders',title:'발주 · 입고 완료',description:'주문부터 실제 입고까지 구매 업무를 연습합니다.',actions:['order','receive']},
 {id:'archive',title:'보관 · 복원',description:'업무 이력을 유지하며 품목을 보관하고 복원합니다.',actions:['archive','restore']},
 {id:'production',title:'BOM 생산관리',description:'원재료 소요량 계산과 완제품 생산을 확인합니다.',actions:['production'],advanced:true,requiresBom:true},
 {id:'data',title:'엑셀 가져오기 · 재고 보고서',description:'여러 품목을 등록하고 재고 보고서를 확인합니다.',actions:['import','report'],advanced:true},
];
export const visibleUnits=bom=>units.filter(u=>!u.requiresBom||bom);
export const unitDone=(u,completed)=>u.actions.every(a=>completed.includes(a));
export const firstAction=(u,completed)=>u.actions.find(a=>!completed.includes(a))||u.actions[0];
export const nextAction=(u,action)=>u.actions[u.actions.indexOf(action)+1]||null;
export const progress=(available,completed)=>({done:available.filter(u=>unitDone(u,completed)).length,total:available.length});
