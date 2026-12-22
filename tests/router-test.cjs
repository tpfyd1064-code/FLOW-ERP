const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const names=['ITEMS','MOVEMENTS','ORDERS','PARTNERS','BOM','BOM_DETAIL','PRODUCTION','PRODUCT_CATALOG','BUSINESS','SETTINGS'];
const tables=Object.fromEntries(names.map((n,i)=>[n,{id:i+1,rows:[['header']]}]));
const ss={getId:()=> 'mock-sheet'};
function sheet(name) {
  const t=tables[name];
  return {
    getSheetId:()=>t.id,
    getLastRow:()=>t.rows.length,
    getRange:(row,col,height,width)=>({
      getValues:()=>t.rows.slice(row-1,row-1+height).map(r=>Array.from({length:width},(_,i)=>r[col-1+i]??'')),
      getDisplayValues:()=>t.rows.slice(row-1,row-1+height).map(r=>Array.from({length:width},(_,i)=>String(r[col-1+i]??''))),
      setValues:values=>values.forEach((r,i)=>r.forEach((v,j)=>{t.rows[row-1+i][col-1+j]=v})),
    }),
    appendRow:r=>t.rows.push([...r]),
    deleteRow:r=>t.rows.splice(r-1,1),
  };
}
let locked=false,atomicBatches=0, failBatch=false;
let publicReply={},publicUrl="";
const context={
  UrlFetchApp:{fetch:url=>(publicUrl=url,{getResponseCode:()=>200,getContentText:()=>JSON.stringify(publicReply)})},
  Date,Number,String,Math,JSON,Error,isNaN,
  getDBSheet:sheet,getDatabase:()=>ss,
  SpreadsheetApp:{flush(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='PPS_LIST_OPERATION'?null:'mock-token'})},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:t=>({setMimeType(){return this},getContent(){return t}})},
  LockService:{getScriptLock:()=>({waitLock(){assert(!locked);locked=true},releaseLock(){locked=false}})},
  Utilities:{formatDate:d=>d.toISOString().slice(0,10)},
  Sheets:{Spreadsheets:{batchUpdate({requests},id){
    assert.equal(id,'mock-sheet');
    assert(requests.length>=1);
    if(failBatch)throw Error('mock batch failure');
    atomicBatches++;
    for(const req of requests){
      if(req.updateCells){const u=req.updateCells;const t=Object.values(tables).find(x=>x.id===u.start.sheetId);u.rows.forEach((r,i)=>r.values.forEach((v,j)=>{t.rows[u.start.rowIndex+i][u.start.columnIndex+j]=(v.userEnteredValue.numberValue??v.userEnteredValue.stringValue)}))}
      if(req.deleteDimension){const r=req.deleteDimension.range,t=Object.values(tables).find(x=>x.id===r.sheetId);t.rows.splice(r.startIndex,r.endIndex-r.startIndex)}
      if(req.appendCells){const a=req.appendCells;const t=Object.values(tables).find(x=>x.id===a.sheetId);a.rows.forEach(row=>t.rows.push(row.values.map(v=>v.userEnteredValue.stringValue??v.userEnteredValue.numberValue)))}
    }
  }}}
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../apps-script/Router.gs'),'utf8'),context);
function call(action,data,token='mock-token'){
  return JSON.parse(context.doPost({postData:{contents:JSON.stringify({action,data,token})}}).getContent());
}
const item={id:'TEST-001',name:'테스트 상품',stock:100,min:20,cost:15000,salePrice:20000,barcode:'00123'};
assert.equal(call('items.create',item,'bad').success,false);
assert.equal(call('items.create',item).success,true);
assert.equal(call('items.create',item).success,false);
assert.equal(call('items.update',{...item,name:'변경된 품목',stock:999}).success,true);
assert.equal(call('inventory.snapshot').data.items[0].stock,100);
assert.equal(call('inventory.snapshot').data.items[0].name,'변경된 품목');
const inbound={id:'MV-1',item:item.id,date:'2026-12-18',type:'입고',qty:20};
assert.equal(call('movements.create',inbound).success,true);
assert.equal(call('movements.create',inbound).success,true); // replay is no-op
assert.equal(call('movements.create',{...inbound,qty:5}).success,false);
assert.equal(call('inventory.snapshot').data.items[0].stock,120);
assert.equal(call('movements.create',{...inbound,id:'MV-2',type:'출고',qty:30}).success,true);
assert.equal(call('inventory.snapshot').data.items[0].stock,90);
assert.equal(call('movements.create',{...inbound,id:'MV-3',type:'출고',qty:91}).success,false);
assert.equal(call('inventory.snapshot').data.moves.length,2);
assert.equal(atomicBatches,2);
failBatch=true;
assert.equal(call('movements.create',{...inbound,id:'MV-4',qty:10}).success,false);
failBatch=false;
assert.equal(call('inventory.snapshot').data.items[0].stock,90);
assert.equal(call('inventory.snapshot').data.moves.length,2);
assert.equal(call('items.delete',{id:item.id}).success,false);
assert.equal(call('movements.create',{...inbound,id:'MV-5',type:'출고',qty:90}).success,true);
assert.equal(call('items.delete',{id:item.id}).success,false); // historical reference
assert.equal(call('items.create',{...item,id:'TEMP',stock:0}).success,true);
assert.equal(call('items.delete',{id:'TEMP'}).success,true);
assert.equal(call('items.create',{...item,id:'BOM-TEST',stock:0}).success,true);
tables.BOM_DETAIL.rows.push(['BOM1','BOM-TEST',1]);
assert.equal(call('items.delete',{id:'BOM-TEST'}).success,false);
assert.equal(call('items.create',{...item,id:'ERROR',name:'=1+1'}).success,false);
assert.equal(locked,false);
console.log('PASS: auth, create/duplicate, update preserves stock, in/out and history, replay, shortage, batch failure, deletion restrictions, formula validation.');

const partner={id:'V-TEST',name:'가상 원두 공급사',businessNumber:'0012345678',type:'매입',phone:'010-0000-0000'};
assert.equal(call('partners.create',partner).success,true);
assert.equal(call('partners.create',{...partner,id:'V-DUP'}).success,false);
assert.equal(call('partners.update',{...partner,name:'변경 공급사'}).success,true);
assert.equal(call('inventory.snapshot').data.partners.find(p=>p.id===partner.id).name,'변경 공급사');
assert.equal(call('partners.create',{id:'SALE',name:'판매',type:'매출'}).success,true);
const order={id:'PO-1',item:item.id,partner:partner.id,date:'2026-12-18',qty:50,unitPrice:15000};
assert.equal(call('orders.create',{...order,id:'INVALID',partner:'SALE'}).success,false);
assert.equal(call('orders.create',order).success,true);
assert.equal(call('orders.create',order).success,true);
assert.equal(call('orders.create',{...order,qty:51}).success,false);
assert.equal(call('inventory.snapshot').data.items.find(p=>p.id===item.id).stock,0);
assert.equal(call('partners.delete',{id:partner.id}).success,false);
assert.equal(call('partners.update',{...partner,type:'매출'}).success,false);
failBatch=true;
assert.equal(call('orders.receive',{id:order.id}).success,false);
failBatch=false;
assert.equal(call('inventory.snapshot').data.orders.find(o=>o.id===order.id).status,'발주완료');
assert.equal(call('inventory.snapshot').data.items.find(p=>p.id===item.id).stock,0);
assert.equal(call('orders.receive',{id:order.id}).success,true);
assert.equal(call('orders.receive',{id:order.id}).success,true);
let snap=call('inventory.snapshot').data;
assert.equal(snap.items.find(p=>p.id===item.id).stock,50);
assert.equal(snap.orders.find(o=>o.id===order.id).status,'입고완료');
assert.equal(snap.moves.filter(m=>m.referenceId===order.id).length,1);
assert.equal(call('orders.cancel',{id:order.id}).success,false);
assert.equal(call('orders.create',{...order,id:'PO-2'}).success,true);
assert.equal(call('orders.cancel',{id:'PO-2'}).success,true);
assert.equal(call('orders.cancel',{id:'PO-2'}).success,true);
assert.equal(call('orders.receive',{id:'PO-2'}).success,false);
assert.equal(call('inventory.snapshot').data.items.find(p=>p.id===item.id).stock,50);
assert.equal(call('partners.delete',{id:'SALE'}).success,true);
assert.equal(locked,false);
console.log('PASS: partner CRUD, duplicate business number, supplier restriction, order create/cancel, atomic receipt, failed batch, replay, reference protection.');

const a={id:'RAW-A',name:'원재료 A',stock:50,unit:'kg'},b={id:'RAW-B',name:'원재료 B',stock:100,unit:'개'},fg={id:'FG-001',name:'완제품',stock:0,unit:'개'};
for(const x of [a,b,fg])assert.equal(call('items.create',x).success,true);
const bom={id:'BOM-V5',product:fg.id,parts:[{item:a.id,qty:0.5},{item:b.id,qty:2}]};
assert.equal(call('bom.create',bom).success,true);
assert.equal(call('bom.create',bom).success,true); // identical retry
assert.equal(call('bom.create',{...bom,parts:[{item:fg.id,qty:1}]}).success,false);
assert.equal(call('bom.create',{id:'BOM-DUP',product:fg.id,parts:[{item:a.id,qty:1},{item:a.id,qty:2}]}).success,false);
assert.equal(call('bom.create',{id:'BOM-CYCLE',product:a.id,parts:[{item:fg.id,qty:1}]}).success,false);
assert.equal(call('bom.update',{...bom,parts:[{item:a.id,qty:1},{item:b.id,qty:2}]}).success,true);
let v5=call('inventory.snapshot').data;
assert.equal(v5.boms.find(x=>x.id===bom.id).parts.length,2);
assert.equal(v5.boms.find(x=>x.id===bom.id).parts[0].qty,1);
const pr={id:'PR-1',bom:bom.id,date:'2026-12-18',qty:10};
const stock=id=>call('inventory.snapshot').data.items.find(x=>x.id===id).stock;
assert.equal(call('production.create',{...pr,id:'PR-SHORT',qty:51}).success,false);
assert.equal(stock(a.id),50);assert.equal(stock(b.id),100);assert.equal(stock(fg.id),0);
failBatch=true;assert.equal(call('production.create',pr).success,false);failBatch=false;
assert.equal(stock(a.id),50);assert.equal(stock(b.id),100);assert.equal(stock(fg.id),0);
assert.equal(call('production.create',pr).success,true);
assert.equal(call('production.create',pr).success,true);
assert.equal(call('production.create',{...pr,qty:11}).success,false);
assert.equal(stock(a.id),40);assert.equal(stock(b.id),80);assert.equal(stock(fg.id),10);
v5=call('inventory.snapshot').data;
assert.equal(v5.production.filter(p=>p.id===pr.id).length,1);
assert.equal(v5.moves.filter(m=>m.referenceId===pr.id).length,3);
assert.equal(call('bom.update',bom).success,false);
assert.equal(call('bom.delete',{id:bom.id}).success,false);
assert.equal(call('bom.create',{...bom,id:'BOM-FREE'}).success,true);
assert.equal(call('bom.delete',{id:'BOM-FREE'}).success,true);
assert(!call('inventory.snapshot').data.boms.some(x=>x.id==='BOM-FREE'));
assert(!tables.BOM_DETAIL.rows.some(x=>x[0]==='BOM-FREE'));
assert.equal(locked,false);
console.log('PASS: BOM create, edit, delete, duplicate/cycle rejection, production availability, atomic failure, replay and history preservation.');

const liveSnap=()=>call('inventory.snapshot').data;
const currentFG=liveSnap().items.find(x=>x.id===fg.id);
assert.equal(call('items.archive',{id:fg.id}).success,true);
assert(liveSnap().items.find(x=>x.id===fg.id).archivedAt);
assert.equal(stock(fg.id),currentFG.stock);
assert.equal(call('items.delete',{id:fg.id}).success,false);
assert.equal(call('movements.create',{id:'MV-ARCH',item:fg.id,type:'입고',qty:1,date:'2026-12-18'}).success,false);
assert.equal(call('production.create',{...pr,id:'PR-ARCH'}).success,false);
assert.equal(call('items.restore',{id:fg.id}).success,true);
assert.equal(liveSnap().items.find(x=>x.id===fg.id).archivedAt,'');
const revision={id:'BOM-V51',oldId:bom.id,product:fg.id,parts:[{item:a.id,qty:0.5},{item:b.id,qty:1}]};
failBatch=true;assert.equal(call('bom.revise',revision).success,false);failBatch=false;
assert.equal(liveSnap().boms.find(x=>x.id===bom.id).archivedAt,'');
assert.equal(call('bom.revise',revision).success,true);
assert.equal(call('bom.revise',revision).success,true);
let v51=liveSnap();
assert(v51.boms.find(x=>x.id===bom.id).archivedAt);
assert.equal(v51.boms.find(x=>x.id===revision.id).archivedAt,'');
assert.equal(v51.production.find(x=>x.id===pr.id).bom,bom.id);
assert.equal(v51.boms.find(x=>x.id===bom.id).parts[0].qty,1);
assert.equal(call('production.create',{...pr,id:'PR-OLD'}).success,false);
assert.equal(call('production.create',{...pr,id:'PR-NEW',bom:revision.id,qty:2}).success,true);
assert.equal(stock(fg.id),currentFG.stock+2);
assert.equal(call('bom.archive',{id:revision.id}).success,true);
assert.equal(call('bom.restore',{id:revision.id}).success,true);
assert.equal(liveSnap().boms.find(x=>x.id===revision.id).archivedAt,'');
assert.equal(call('bom.restore',{id:bom.id}).success,true);
assert.equal(liveSnap().boms.find(x=>x.id===bom.id).archivedAt,'');
assert.equal(locked,false);
console.log('PASS: item archive/restore, preserved balances and history, archived transactions rejected, BOM revision atomicity, replay, prior production linkage and restore.');

// V6 integration regressions (all Google/external calls mocked).
tables.PRODUCT_CATALOG.rows.push(['0001','원두 A','1kg','','','','01234','','','','','','KORAIL_DISTRIBUTION_20260928']);
for(let i=2;i<=30;i++)tables.PRODUCT_CATALOG.rows.push([String(i),'원두 '+i,'','','','','','','','','','','KORAIL_DISTRIBUTION_20260928']);
let cat=call('catalog.search',{query:'원두',page:1});
assert.equal(cat.data.total,30);assert.equal(cat.data.items.length,25);
assert.equal(call('catalog.search',{query:'원두',page:2}).data.items.length,5);
assert.equal(call('catalog.search',{query:'01234'}).data.items[0].id,'0001');
const batch=[{id:'XLS-01',name:'가상 엑셀',stock:3,barcode:'000012'},{id:'XLS-02',name:'가상 엑셀2',stock:5}];
const pre=tables.ITEMS.rows.length;
assert.equal(call('items.import',{items:[...batch,{id:item.id,name:'중복'}]}).data.count,0);
assert.equal(tables.ITEMS.rows.length,pre);
failBatch=true;assert.equal(call('items.import',{items:batch}).success,false);failBatch=false;
assert.equal(tables.ITEMS.rows.length,pre);
assert.equal(call('items.import',{items:batch}).data.count,2);
assert.equal(call('items.import',{items:batch}).data.count,0);
assert.equal(tables.ITEMS.rows.length,pre+2);
assert.equal(call('inventory.snapshot').data.items.find(x=>x.id==='XLS-01').barcode,'000012');
assert.equal(call('items.create',{id:'CAT-01',name:'카탈로그 참고',dataSource:'KORAIL_DISTRIBUTION_20260928'}).success,true);
assert.equal(call('inventory.snapshot').data.items.find(x=>x.id==='CAT-01').dataSource,'KORAIL_DISTRIBUTION_20260928');
assert.equal(call('settings.get').data.industry,'retail');
const setting={businessName:'가상 사업장',industry:'manufacturing',industryCode:'C',industryName:'제조'};
assert.equal(call('settings.save',setting).data.industry,'manufacturing');
assert.equal(call('settings.get').data.businessName,setting.businessName);
assert.equal(call('settings.save',{...setting,industry:'food'}).data.industry,'food');
assert.equal(tables.BUSINESS.rows.length,2);assert.equal(tables.SETTINGS.rows.length,2);
assert.equal(call('settings.save',{...setting,industry:'toString'}).success,false);
publicReply={status_code:'OK',data:[{b_no:partner.businessNumber,b_stt_cd:'01',tax_type:'일반과세자'}]};
assert.equal(call('partners.status',{id:partner.id}).data.status,'계속사업자');
assert.equal(call('inventory.snapshot').data.partners.find(p=>p.id===partner.id).businessStatus,'계속사업자');
publicReply={status_code:'ERROR'};assert.equal(call('partners.status',{id:partner.id}).success,false);
publicReply={header:{resultCode:'00'},body:[{indsLclsCd:'I2',indsLclsNm:'음식'}]};
assert.deepEqual(call('public.industries',{}).data,[{code:'I2',name:'음식'}]);
publicReply={response:{header:{resultCode:'00'},body:{totalCount:1,items:[{prdctIdntNo:'123',krnPrdctNm:'가상 조달 물품'}]}}};
assert.equal(call('public.pps',{query:'물품'}).data.items[0].id,'PPS-123');
assert.equal(new URL(publicUrl).pathname,'/1230000/ao/ThngListInfoService02/getThngPrdnmLocplcAccotListInfoInfoPrdlstSearch02');
assert.equal(new URL(publicUrl).searchParams.get('krnPrdctNm'),'물품');
call('public.pps',{query:'23657020',page:2});
assert.equal(new URL(publicUrl).searchParams.get('prdctIdntNo'),'23657020');
assert.equal(new URL(publicUrl).searchParams.get('pageNo'),'2');
publicReply={response:{header:{resultCode:'03'},body:{}}};
assert.equal(call('public.pps',{query:'없는품목'}).data.items.length,0);
console.log('PASS: catalog pagination & leading zero, import atomicity/duplicate/failed batch, source, persisted settings, NTS/SBIZ/PPS mock mapping.');
