import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInventoryReport,filterMovements,summarizeMovements} from '../src/reports.js';
import {buildCSV} from '../src/import.js';
test('report considers only pending orders and retains archived inventory value',()=>{
  const data={items:[{id:'A',stock:2,min:10,cost:100},{id:'B',stock:0,min:5,cost:10,archivedAt:'2026-12-20'},{id:'C',stock:3,min:1,cost:50}],orders:[{item:'A',qty:3,status:'발주완료'},{item:'A',qty:10,status:'입고완료'},{item:'A',qty:5,status:'취소'}]};
  const [a,b,c]=buildInventoryReport(data);
  assert.deepEqual([a.asset,a.incoming,a.shortage,a.suggested,a.status],[200,3,8,5,'재고 부족']);
  assert.equal(b.suggested,0);assert.equal(b.status,'보관');assert.equal(c.status,'정상');
  assert.equal(data.items[0].suggested,undefined);
});
test('movement period is inclusive, filters by type and item, and preserves original order',()=>{
  const input=[{date:'2026-12-01',item:'A',type:'입고'},{date:'2026-12-22',item:'A',type:'출고'},{date:'2026-12-23',item:'B',type:'입고'}];
  assert.equal(filterMovements(input,{from:'2026-12-01',to:'2026-12-22'}).length,2);
  assert.deepEqual(summarizeMovements(filterMovements(input,{itemId:'A'})),{inbound:1,outbound:1});
  assert.equal(filterMovements(input,{type:'출고'})[0],input[1]);
  assert.equal(input[0].date,'2026-12-01');
});
test('CSV is UTF-8 BOM, quotes correctly and neutralizes formula prefixes',()=>{
  assert.equal(buildCSV([['한글','a"b','=1+1','  @SUM(A1)','-123',-123]]),'\uFEFF"한글","a""b","\'=1+1","\'  @SUM(A1)","\'-123","-123"');
});
