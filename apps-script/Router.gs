// FLOW ERP V8.0 — keep Code.gs, Database.gs, Catalog.gs and PublicAPI.gs unchanged.
// Enable the advanced Google Sheets API service (identifier: Sheets).
function setupErpToken() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("ERP_API_TOKEN")) {
    props.setProperty("ERP_API_TOKEN", Utilities.getUuid() + Utilities.getUuid());
  }
  Logger.log("ERP 인증키 준비 완료");
}

function doGet() {
  return erpJson({success:true,message:"FLOW ERP API Server",version:"8.0"});
}

function erpJson(result) {
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); }
  catch (_) { return erpJson({success:false,message:"요청 형식을 확인하세요."}); }
  const token = PropertiesService.getScriptProperties().getProperty("ERP_API_TOKEN");
  if (!token || !req || req.token !== token) {
    return erpJson({success:false,message:"인증 실패"});
  }
  try {
    const d = req.data || {};
    let result;
    switch(req.action) {
      case "catalog.search": result = erpCatalog_(d); break;
      case "items.import": result = erpLocked_(() => erpImport_(d)); break;
      case "settings.get": result = erpLocked_(erpSettings_); break;
      case "settings.save": result = erpLocked_(() => erpSaveSettings_(d)); break;
      case "partners.status": result = erpCheckPartner_(d); break;
      case "public.industries": result = erpIndustries_(); break;
      case "public.pps": result = erpPps_(d); break;
      case "items.list": result = erpLocked_(erpGetItems); break;
      case "inventory.snapshot": result = erpLocked_(erpSnapshot_); break;
      case "items.create": result = erpLocked_(() => erpCreateItem(d)); break;
      case "items.update": result = erpLocked_(() => erpUpdateItem_(d)); break;
      case "items.delete": result = erpLocked_(() => erpDeleteItem_(d)); break;
      case "movements.create": result = erpLocked_(() => erpCreateMovement_(d)); break;
      case "partners.create": result = erpLocked_(() => erpSavePartner_(d,false)); break;
      case "partners.update": result = erpLocked_(() => erpSavePartner_(d,true)); break;
      case "partners.delete": result = erpLocked_(() => erpDeletePartner_(d)); break;
      case "orders.create": result = erpLocked_(() => erpCreateOrder_(d)); break;
      case "orders.receive": result = erpLocked_(() => erpReceiveOrder_(d)); break;
      case "orders.cancel": result = erpLocked_(() => erpCancelOrder_(d)); break;
      case "bom.create": result = erpLocked_(() => erpSaveBom_(d,false)); break;
      case "bom.update": result = erpLocked_(() => erpSaveBom_(d,true)); break;
      case "bom.delete": result = erpLocked_(() => erpDeleteBom_(d)); break;
      case "production.create": result = erpLocked_(() => erpCreateProduction_(d)); break;
      case "items.archive": result = erpLocked_(() => erpSetItemArchive_(d,true)); break;
      case "items.restore": result = erpLocked_(() => erpSetItemArchive_(d,false)); break;
      case "bom.archive": result = erpLocked_(() => erpSetBomArchive_(d,true)); break;
      case "bom.restore": result = erpLocked_(() => erpSetBomArchive_(d,false)); break;
      case "bom.revise": result = erpLocked_(() => erpReviseBom_(d)); break;
      default: return erpJson({success:false,message:"지원하지 않는 요청입니다."});
    }
    return erpJson({success:true,data:result});
  } catch (error) {
    return erpJson({success:false,message:error.message});
  }
}

function erpLocked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); }
  finally { lock.releaseLock(); }
}

function erpRows_(name, width) {
  const sheet = getDBSheet(name);
  const last = sheet.getLastRow();
  return {
    sheet,
    rows:last < 2 ? [] : sheet.getRange(2,1,last-1,width).getValues()
      .map((v,i)=>({v,row:i+2})).filter(r=>r.v[0]!=="")
  };
}

function erpText_(value, label, required, max) {
  const text = String(value == null ? "" : value).trim();
  if (required && !text) throw new Error(label + "은(는) 필수입니다.");
  if (text.length > (max || 500)) throw new Error(label + "이(가) 너무 깁니다.");
  if (text.startsWith("=")) throw new Error("수식으로 시작하는 문자는 등록할 수 없습니다.");
  return text;
}
function erpNumber_(value, label, positive) {
  const n = Number(value == null ? 0 : value);
  if (!Number.isFinite(n) || n < 0 || (positive && n <= 0) || n > 1e12)
    throw new Error(label + "을(를) 확인하세요.");
  return n;
}
function erpRound_(n) { return Math.round(n*1e6)/1e6; }
function erpDate_(v) {
  return v instanceof Date ? Utilities.formatDate(v,"Asia/Seoul","yyyy-MM-dd") : String(v || "");
}
function erpItem_(v) {
  return {id:String(v[0]),name:String(v[1]),category:String(v[2]),barcode:String(v[3]),
    specification:String(v[4]),unit:String(v[5]),stock:Number(v[6]),min:Number(v[7]),
    cost:Number(v[8]),salePrice:Number(v[9]),location:String(v[10]),dataSource:String(v[11]),
    createdAt:erpDate_(v[12]),archivedAt:erpDate_(v[13])};
}
function erpGetItems() {
  return erpRows_("ITEMS",14).rows.map(r=>erpItem_(r.v));
}
function erpItemInput_(d) {
  return {
    id:erpText_(d.id,"품목코드",true,100),
    name:erpText_(d.name,"품목명",true,200),
    category:erpText_(d.category || "상품","분류",true,100),
    barcode:erpText_(d.barcode,"바코드",false,100),
    specification:erpText_(d.specification,"규격",false,200),
    unit:erpText_(d.unit || "개","단위",true,30),
    min:erpNumber_(d.min,"안전재고",false),
    cost:erpNumber_(d.cost,"매입 단가",false),
    salePrice:erpNumber_(d.salePrice,"판매 단가",false),
    location:erpText_(d.location,"보관 위치",false,200)
  };
}
function erpCreateItem(d) {
  const x=erpItemInput_(d), stock=erpRound_(erpNumber_(d.stock,"현재 재고",false));
  const table=erpRows_("ITEMS",14);
  if (table.rows.some(r=>String(r.v[0])===x.id)) throw new Error("이미 등록된 품목코드입니다.");
  table.sheet.appendRow([x.id,x.name,x.category,x.barcode,x.specification,x.unit,
    stock,x.min,x.cost,x.salePrice,x.location,erpSource_(d.dataSource),new Date()]);
  SpreadsheetApp.flush();
  return {id:x.id,name:x.name};
}
function erpUpdateItem_(d) {
  const x=erpItemInput_(d), table=erpRows_("ITEMS",14);
  const row=table.rows.find(r=>String(r.v[0])===x.id);
  if(!row) throw new Error("품목을 찾을 수 없습니다.");
  if(row.v[13])throw new Error("보관된 품목은 먼저 복원하세요.");
  // Stock, created_at and data_source retain their original values.
  table.sheet.getRange(row.row,2,1,10).setValues([[
    x.name,x.category,x.barcode,x.specification,x.unit,row.v[6],x.min,x.cost,x.salePrice,x.location
  ]]);
  SpreadsheetApp.flush();
  return {id:x.id,name:x.name};
}
function erpDeleteItem_(d) {
  const id=erpText_(d.id,"품목코드",true,100),table=erpRows_("ITEMS",14);
  const row=table.rows.find(r=>String(r.v[0])===id);
  if(!row) throw new Error("품목을 찾을 수 없습니다.");
  if(Number(row.v[6])!==0) throw new Error("현재 재고가 0인 품목만 삭제할 수 있습니다.");
  // Match schema from initializeDatabase(), including all known product/material references.
  const refs=[["MOVEMENTS",8,2],["ORDERS",7,3],["BOM",3,1],["BOM_DETAIL",3,1],["PRODUCTION",6,3]];
  for(const [name,width,index] of refs) {
    if(erpRows_(name,width).rows.some(r=>String(r.v[index])===id))
      throw new Error("연결된 업무 이력이 있어 삭제할 수 없습니다: "+name);
  }
  table.sheet.deleteRow(row.row);
  SpreadsheetApp.flush();
  return {id};
}

function erpMovement_(v) {
  return {id:String(v[0]),date:erpDate_(v[1]),item:String(v[2]),type:String(v[3]),
    qty:Number(v[4]),partner:String(v[5]),referenceId:String(v[6]),memo:String(v[7])};
}
function erpPartners_() {
  return erpRows_("PARTNERS",9).rows.map(r=>erpPartner_(r.v));
}
function erpSnapshot_() {
  return {items:erpGetItems(),moves:erpRows_("MOVEMENTS",8).rows.map(r=>erpMovement_(r.v)).reverse(),
    partners:erpPartners_(),orders:erpRows_("ORDERS",7).rows.map(r=>erpOrder_(r.v)).reverse(),boms:erpGetBoms_(),production:erpRows_("PRODUCTION",6).rows.map(r=>erpProduction_(r.v)).reverse()};
}
// Atomic inventory update + journal entry, via advanced Sheets service.
function erpCreateMovement_(d) {
  const id=erpText_(d.id,"입출고 ID",true,120), item=erpText_(d.item,"품목코드",true,100);
  const type=String(d.type || "");
  if(!["입고","출고"].includes(type)) throw new Error("입출고 구분을 확인하세요.");
  const qty=erpRound_(erpNumber_(d.qty,"수량",true));
  if(qty<=0) throw new Error("수량은 0보다 커야 합니다.");
  const date=erpText_(d.date,"일자",true,10);
  const parsed=new Date(date+"T00:00:00Z");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)
    throw new Error("일자 형식을 확인하세요.");
  const partner=erpText_(d.partner,"거래처",false,100), memo=erpText_(d.memo,"비고",false,500);
  const moves=erpRows_("MOVEMENTS",8);
  const prior=moves.rows.find(r=>String(r.v[0])===id);
  if(prior){
    const p=erpMovement_(prior.v);
    if(p.item!==item||p.type!==type||p.qty!==qty||p.date!==date||p.partner!==partner||p.memo!==memo)
      throw new Error("동일한 요청 ID에 다른 내용이 포함되어 있습니다. 기존 입출고 내역을 확인하세요.");
    return {id};
  }
  const table=erpRows_("ITEMS",14), row=table.rows.find(r=>String(r.v[0])===item);
  if(!row||row.v[13]) throw new Error("사용 중인 품목을 선택하세요. 보관된 품목은 먼저 복원하세요.");
  if(partner&&!erpPartners_().some(p=>p.id===partner)) throw new Error("등록된 거래처를 선택하세요.");
  const current=erpNumber_(row.v[6],"현재 재고",false);
  const next=erpRound_(current+(type==="입고"?qty:-qty));
  if(next<0) throw new Error("현재 재고보다 많은 수량을 출고할 수 없습니다.");
  if(next>1e12) throw new Error("재고 수량 한도를 초과했습니다.");
  const cell=v=>({userEnteredValue:typeof v==="number"?{numberValue:v}:{stringValue:String(v)}});
  // Explicit service check prevents a partial write before the service is configured.
  if(typeof Sheets==="undefined") throw new Error("Apps Script 서비스에 Google Sheets API를 추가하세요.");
  const requests=[
    {updateCells:{start:{sheetId:table.sheet.getSheetId(),rowIndex:row.row-1,columnIndex:6},
      rows:[{values:[cell(next)]}],fields:"userEnteredValue"}},
    {appendCells:{sheetId:moves.sheet.getSheetId(),rows:[{values:[id,date,item,type,qty,partner,"",memo].map(cell)}],fields:"userEnteredValue"}}
  ];
  Sheets.Spreadsheets.batchUpdate({requests},getDatabase().getId());
  return {id,stock:next};
}

function testErpRouter() {
  const token=PropertiesService.getScriptProperties().getProperty("ERP_API_TOKEN");
  const response=JSON.parse(doPost({postData:{contents:JSON.stringify({token,action:"inventory.snapshot"})}}).getContent());
  if(!response.success) throw new Error(response.message);
  // Read-only authorization test for the advanced service.
  Sheets.Spreadsheets.get(getDatabase().getId(),{fields:"spreadsheetId"});
  Logger.log("ERP API 연결 성공");
  Logger.log("품목 수: "+response.data.items.length+", 입출고 수: "+response.data.moves.length);
  Logger.log("거래처 수: "+response.data.partners.length+", 발주 수: "+response.data.orders.length);
  Logger.log("BOM 수: "+response.data.boms.length+", 생산 수: "+response.data.production.length);
  Logger.log("Google Sheets API 서비스 연결 성공");
}

// PARTNERS: id, name, business_number, type, representative, phone, email, address, business_status
function erpPartner_(v) {
  return {id:String(v[0]),name:String(v[1]),businessNumber:String(v[2]),type:String(v[3]),
    representative:String(v[4]),phone:String(v[5]),email:String(v[6]),address:String(v[7]),businessStatus:String(v[8]||"미확인")};
}
function erpPartnerInput_(d) {
  const type=erpText_(d.type,"거래 구분",true,20);
  if(!["매입","매출","매입·매출"].includes(type)) throw new Error("거래 구분을 확인하세요.");
  const businessNumber=erpText_(d.businessNumber,"사업자등록번호",false,30).replace(/[-\s]/g,"");
  if(businessNumber&&!/^\d{10}$/.test(businessNumber)) throw new Error("사업자등록번호는 숫자 10자리입니다. (실제 사업자 확인은 별도)");
  const email=erpText_(d.email,"이메일",false,200);
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("이메일 형식을 확인하세요.");
  return {id:erpText_(d.id,"거래처코드",true,100),name:erpText_(d.name,"거래처명",true,200),
    businessNumber,type,representative:erpText_(d.representative,"대표자",false,100),
    phone:erpText_(d.phone,"연락처",false,50),email,address:erpText_(d.address,"주소",false,300)};
}
function erpSavePartner_(d,edit) {
  const x=erpPartnerInput_(d), table=erpRows_("PARTNERS",9);
  const existing=table.rows.find(r=>String(r.v[0])===x.id);
  if(edit&&!existing) throw new Error("거래처를 찾을 수 없습니다.");
  if(!edit&&existing) throw new Error("이미 등록된 거래처코드입니다.");
  if(x.businessNumber&&table.rows.some(r=>String(r.v[0])!==x.id&&String(r.v[2]).replace(/[-\s]/g,"")===x.businessNumber))
    throw new Error("동일한 사업자등록번호의 거래처가 있습니다.");
  // Prevent changing a supplier to a sales-only partner while open purchase orders remain.
  if(edit&&x.type==="매출"&&erpRows_("ORDERS",7).rows.some(r=>String(r.v[2])===x.id&&String(r.v[6])==="발주완료"))
    throw new Error("미입고 발주가 있는 거래처는 매출 전용으로 바꿀 수 없습니다.");
  const keepStatus=edit&&String(existing.v[2]).replace(/[-\s]/g,"")===x.businessNumber;
  const values=[x.name,x.businessNumber,x.type,x.representative,x.phone,x.email,x.address,keepStatus?String(existing.v[8]||"미확인"):"미확인"];
  if(edit) table.sheet.getRange(existing.row,2,1,8).setValues([values]);
  else table.sheet.appendRow([x.id,...values]);
  SpreadsheetApp.flush();
  return {id:x.id,name:x.name};
}
function erpDeletePartner_(d) {
  const id=erpText_(d.id,"거래처코드",true,100),table=erpRows_("PARTNERS",9);
  const row=table.rows.find(r=>String(r.v[0])===id);
  if(!row) throw new Error("거래처를 찾을 수 없습니다.");
  if(erpRows_("MOVEMENTS",8).rows.some(r=>String(r.v[5])===id)||erpRows_("ORDERS",7).rows.some(r=>String(r.v[2])===id))
    throw new Error("입출고 또는 발주 이력이 있는 거래처는 삭제할 수 없습니다.");
  table.sheet.deleteRow(row.row);SpreadsheetApp.flush();return {id};
}
function erpOrder_(v) {
  return {id:String(v[0]),date:erpDate_(v[1]),partner:String(v[2]),item:String(v[3]),
    qty:Number(v[4]),unitPrice:Number(v[5]),status:String(v[6])};
}
function erpValidDate_(v) {
  const date=erpText_(v,"일자",true,10), parsed=new Date(date+"T00:00:00Z");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)
    throw new Error("일자 형식을 확인하세요.");
  return date;
}
function erpCreateOrder_(d) {
  const id=erpText_(d.id,"발주번호",true,100),date=erpValidDate_(d.date),
    item=erpText_(d.item,"품목코드",true,100),partner=erpText_(d.partner,"거래처코드",true,100),
    qty=erpRound_(erpNumber_(d.qty,"발주량",true)),unitPrice=erpNumber_(d.unitPrice,"발주 단가",false);
  if(qty<=0) throw new Error("발주량은 0보다 커야 합니다.");
  const table=erpRows_("ORDERS",7);
  const prior=table.rows.find(r=>String(r.v[0])===id);
  if(prior) {
    const p=erpOrder_(prior.v);
    if(p.date!==date||p.item!==item||p.partner!==partner||p.qty!==qty||p.unitPrice!==unitPrice)
      throw new Error("같은 발주번호에 다른 내용이 포함되어 있습니다.");
    return {id};
  }
  if(!erpGetItems().some(r=>r.id===item&&!r.archivedAt)) throw new Error("등록된 품목을 선택하세요.");
  if(!erpPartners_().some(p=>p.id===partner&&["매입","매입·매출"].includes(p.type))) throw new Error("매입 가능한 거래처를 선택하세요.");
  table.sheet.appendRow([id,date,partner,item,qty,unitPrice,"발주완료"]);
  SpreadsheetApp.flush();
  return {id};
}
function erpCancelOrder_(d) {
  const id=erpText_(d.id,"발주번호",true,100),table=erpRows_("ORDERS",7),row=table.rows.find(r=>String(r.v[0])===id);
  if(!row) throw new Error("발주를 찾을 수 없습니다.");
  const p=erpOrder_(row.v);
  if(p.status==="취소") return {id};
  if(p.status!=="발주완료") throw new Error("미입고 발주만 취소할 수 있습니다.");
  table.sheet.getRange(row.row,7,1,1).setValues([["취소"]]);SpreadsheetApp.flush();
  return {id};
}
function erpReceiveOrder_(d) {
  const id=erpText_(d.id,"발주번호",true,100),orders=erpRows_("ORDERS",7);
  const row=orders.rows.find(r=>String(r.v[0])===id);
  if(!row) throw new Error("발주를 찾을 수 없습니다.");
  const p=erpOrder_(row.v),moves=erpRows_("MOVEMENTS",8),movementId="MV-ORDER-"+id;
  const recorded=moves.rows.filter(r=>String(r.v[0])===movementId||String(r.v[6])===id);
  if(p.status==="입고완료") {
    if(recorded.length===1){const m=erpMovement_(recorded[0].v);if(m.id===movementId&&m.referenceId===id&&m.item===p.item&&m.partner===p.partner&&m.type==="입고"&&m.qty===p.qty)return {id}}
    throw new Error("발주 상태와 입고 이력이 일치하지 않습니다. 관리자 확인이 필요합니다.");
  }
  if(p.status!=="발주완료") throw new Error("미입고 발주만 입고 처리할 수 있습니다.");
  if(recorded.length) throw new Error("이미 입고 이력이 존재합니다. 중복 입고를 차단했습니다.");
  const table=erpRows_("ITEMS",14),stockRow=table.rows.find(r=>String(r.v[0])===p.item);
  if(!stockRow) throw new Error("발주 품목을 찾을 수 없습니다.");
  const next=erpRound_(erpNumber_(stockRow.v[6],"현재 재고",false)+erpNumber_(p.qty,"발주량",true));
  if(next>1e12) throw new Error("재고 수량 한도를 초과했습니다.");
  if(typeof Sheets==="undefined")throw new Error("Apps Script 서비스에 Google Sheets API를 추가하세요.");
  const cell=v=>({userEnteredValue:typeof v==="number"?{numberValue:v}:{stringValue:String(v)}});
  const date=Utilities.formatDate(new Date(),"Asia/Seoul","yyyy-MM-dd");
  const requests=[
    {updateCells:{start:{sheetId:table.sheet.getSheetId(),rowIndex:stockRow.row-1,columnIndex:6},rows:[{values:[cell(next)]}],fields:"userEnteredValue"}},
    {appendCells:{sheetId:moves.sheet.getSheetId(),rows:[{values:[movementId,date,p.item,"입고",p.qty,p.partner,id,"발주 입고 "+id].map(cell)}],fields:"userEnteredValue"}},
    {updateCells:{start:{sheetId:orders.sheet.getSheetId(),rowIndex:row.row-1,columnIndex:6},rows:[{values:[cell("입고완료")]}],fields:"userEnteredValue"}}
  ];
  Sheets.Spreadsheets.batchUpdate({requests},getDatabase().getId());
  return {id,stock:next};
}

// BOM and production — quantities are per one finished-product unit.
function erpCell_(v) {
  return {userEnteredValue:typeof v==="number"?{numberValue:v}:{stringValue:String(v)}};
}
function erpAppend_(sheet,rows) {
  return {appendCells:{sheetId:sheet.getSheetId(),rows:rows.map(row=>({values:row.map(erpCell_)})),fields:"userEnteredValue"}};
}
function erpUpdate_(sheet,row,col,values) {
  return {updateCells:{start:{sheetId:sheet.getSheetId(),rowIndex:row-1,columnIndex:col-1},
    rows:[{values:values.map(erpCell_)}],fields:"userEnteredValue"}};
}
function erpDeleteRows_(sheet,rows) {
  return rows.slice().sort((a,b)=>b-a).map(row=>({deleteDimension:{range:{
    sheetId:sheet.getSheetId(),dimension:"ROWS",startIndex:row-1,endIndex:row}}}));
}
function erpBatch_(requests) {
  if(typeof Sheets==="undefined") throw new Error("Apps Script 서비스에 Google Sheets API를 추가하세요.");
  Sheets.Spreadsheets.batchUpdate({requests},getDatabase().getId());
}
function erpGetBoms_() {
  const detail=erpRows_("BOM_DETAIL",3).rows;
  return erpRows_("BOM",4).rows.map(r=>({
    id:String(r.v[0]),product:String(r.v[1]),createdAt:erpDate_(r.v[2]),archivedAt:erpDate_(r.v[3]),
    parts:detail.filter(d=>String(d.v[0])===String(r.v[0])).map(d=>({item:String(d.v[1]),qty:Number(d.v[2])}))
  }));
}
function erpProduction_(v) {
  return {id:String(v[0]),date:erpDate_(v[1]),bom:String(v[2]),product:String(v[3]),qty:Number(v[4]),status:String(v[5])};
}
function erpBomInput_(d,excludeId) {
  const id=erpText_(d.id,"BOM 코드",true,100),product=erpText_(d.product,"완제품 코드",true,100);
  if(!Array.isArray(d.parts)||d.parts.length<1||d.parts.length>100) throw new Error("자재를 1~100개 등록하세요.");
  const items=erpGetItems();
  if(!items.some(p=>p.id===product&&!p.archivedAt)) throw new Error("등록된 완제품을 선택하세요.");
  const parts=d.parts.map(p=>({item:erpText_(p.item,"자재 코드",true,100),qty:erpRound_(erpNumber_(p.qty,"소요량",true))}));
  const seen=new Set();
  for(const p of parts){
    if(p.item===product)throw new Error("완제품 자체를 자재로 사용할 수 없습니다.");
    if(seen.has(p.item))throw new Error("같은 자재는 한 번만 등록하세요.");
    if(p.qty<=0)throw new Error("자재 소요량은 0보다 커야 합니다.");
    if(!items.some(x=>x.id===p.item&&!x.archivedAt))throw new Error("등록된 자재를 선택하세요.");
    seen.add(p.item);
  }
  // Avoid cyclic recipe relationships, including across alternative BOMs.
  const edges=new Map();
  for(const b of [...erpGetBoms_().filter(b=>b.id!==id&&b.id!==excludeId&&!b.archivedAt),{product,parts}]){
    if(!edges.has(b.product))edges.set(b.product,[]);
    edges.get(b.product).push(...b.parts.map(p=>p.item));
  }
  function reaches(start,target){
    const visited=new Set(), stack=[start];
    while(stack.length){
      const at=stack.pop();if(at===target)return true;
      if(visited.has(at))continue;visited.add(at);stack.push(...(edges.get(at)||[]));
    }
    return false;
  }
  for(const p of parts)if(reaches(p.item,product))throw new Error("순환 자재 구성은 등록할 수 없습니다.");
  return {id,product,parts};
}
function erpSameParts_(a,b){
  return a.length===b.length&&a.every(p=>b.some(q=>p.item===q.item&&p.qty===q.qty));
}
function erpSaveBom_(d,edit) {
  const x=erpBomInput_(d),table=erpRows_("BOM",4),detail=erpRows_("BOM_DETAIL",3);
  const existing=table.rows.find(r=>String(r.v[0])===x.id);
  const oldDetail=detail.rows.filter(r=>String(r.v[0])===x.id);
  if(edit&&!existing)throw new Error("BOM을 찾을 수 없습니다.");
  if(edit&&existing.v[3])throw new Error("보관된 BOM은 먼저 복원하세요.");
  if(!edit&&existing){
    const old=oldDetail.map(r=>({item:String(r.v[1]),qty:Number(r.v[2])}));
    if(String(existing.v[1])===x.product&&erpSameParts_(old,x.parts))return {id:x.id};
    throw new Error("이미 등록된 BOM 코드입니다.");
  }
  if(!edit&&oldDetail.length)throw new Error("BOM 상세 데이터가 먼저 존재합니다. 관리자의 확인이 필요합니다.");
  if(edit&&erpRows_("PRODUCTION",6).rows.some(r=>String(r.v[2])===x.id))
    throw new Error("생산 이력이 있는 BOM은 수정할 수 없습니다. 새 BOM으로 등록하세요.");
  const requests=edit?[erpUpdate_(table.sheet,existing.row,2,[x.product]),...erpDeleteRows_(detail.sheet,oldDetail.map(r=>r.row))]
    :[erpAppend_(table.sheet,[[x.id,x.product,Utilities.formatDate(new Date(),"Asia/Seoul","yyyy-MM-dd")]])];
  requests.push(erpAppend_(detail.sheet,x.parts.map(p=>[x.id,p.item,p.qty])));
  erpBatch_(requests);return {id:x.id};
}
function erpDeleteBom_(d) {
  const id=erpText_(d.id,"BOM 코드",true,100),table=erpRows_("BOM",4),detail=erpRows_("BOM_DETAIL",3);
  const row=table.rows.find(r=>String(r.v[0])===id);
  if(!row)throw new Error("BOM을 찾을 수 없습니다.");
  if(erpRows_("PRODUCTION",6).rows.some(r=>String(r.v[2])===id))throw new Error("생산 이력이 있는 BOM은 삭제할 수 없습니다.");
  erpBatch_([...erpDeleteRows_(detail.sheet,detail.rows.filter(r=>String(r.v[0])===id).map(r=>r.row)),...erpDeleteRows_(table.sheet,[row.row])]);
  return {id};
}
function erpCreateProduction_(d) {
  const id=erpText_(d.id,"생산번호",true,100),bomId=erpText_(d.bom,"BOM 코드",true,100),date=erpValidDate_(d.date);
  const qty=erpRound_(erpNumber_(d.qty,"생산량",true));
  if(qty<=0)throw new Error("생산량은 0보다 커야 합니다.");
  const production=erpRows_("PRODUCTION",6),moves=erpRows_("MOVEMENTS",8);
  const prior=production.rows.find(r=>String(r.v[0])===id);
  if(prior){
    const p=erpProduction_(prior.v);
    if(p.bom===bomId&&p.date===date&&p.qty===qty&&p.status==="생산완료")return {id};
    throw new Error("이미 다른 내용으로 등록된 생산번호입니다.");
  }
  if(moves.rows.some(r=>String(r.v[6])===id||String(r.v[0]).startsWith("MV-PROD-"+id+"-")))
    throw new Error("생산 입출고 이력이 먼저 존재합니다. 중복 생산을 차단했습니다.");
  const b=erpGetBoms_().find(row=>row.id===bomId);
  if(!b||b.archivedAt||!b.parts.length)throw new Error("사용 중인 BOM을 선택하세요.");
  const table=erpRows_("ITEMS",14);
  const getRow=item=>table.rows.find(r=>String(r.v[0])===item);
  const product=getRow(b.product);
  if(!product||product.v[13])throw new Error("완제품이 없거나 보관 상태입니다. 먼저 복원하세요.");
  const requests=[],journal=[],seen=new Set();
  b.parts.forEach((p,i)=>{
    if(p.item===b.product||seen.has(p.item))throw new Error("BOM 자재 구성을 확인하세요.");
    seen.add(p.item);
    const row=getRow(p.item);
    if(!row||row.v[13])throw new Error("자재가 없거나 보관 상태입니다: "+p.item);
    const need=erpRound_(erpNumber_(p.qty,"자재 소요량",true)*qty);
    if(!Number.isFinite(need)||need<=0||need>1e12)throw new Error("자재 소요량 한도를 확인하세요.");
    const available=erpNumber_(row.v[6],"자재 재고",false);
    const next=erpRound_(available-need);
    if(next<0)throw new Error("자재 재고 부족: "+row.v[1]+" (필요 "+need+", 현재 "+available+")");
    requests.push(erpUpdate_(table.sheet,row.row,7,[next]));
    journal.push(["MV-PROD-"+id+"-"+i,date,p.item,"출고",need,"",id,"생산 자재 투입"]);
  });
  const next=erpRound_(erpNumber_(product.v[6],"완제품 재고",false)+qty);
  if(next>1e12)throw new Error("완제품 재고 수량 한도를 초과했습니다.");
  requests.push(erpUpdate_(table.sheet,product.row,7,[next]));
  journal.push(["MV-PROD-"+id+"-OUT",date,b.product,"입고",qty,"",id,"완제품 생산"]);
  requests.push(erpAppend_(moves.sheet,journal),erpAppend_(production.sheet,[[id,date,bomId,b.product,qty,"생산완료"]]));
  erpBatch_(requests);return {id,stock:next};
}

// Run manually once before deployment. Adds only the two new headers, never clears data.
function setupArchiveColumns() {
  erpLocked_(()=>{
    const required=[["ITEMS",14],["BOM",4]];
    for(const [name,col] of required){
      const sheet=getDBSheet(name);
      if(sheet.getMaxColumns()>=col){
        const value=String(sheet.getRange(1,col).getValue()||"").trim();
        if(value&&value!=="archived_at")throw new Error(name+"의 "+col+"열이 이미 사용 중입니다. 데이터 보호를 위해 중단했습니다.");
        if(!value&&sheet.getLastColumn()>=col&&sheet.getLastRow()>1&&sheet.getRange(2,col,sheet.getLastRow()-1,1).getValues().some(r=>r[0]!==""))
          throw new Error(name+" 보관 열에 기존 데이터가 있습니다. 확인이 필요합니다.");
      }
    }
    for(const [name,col] of required){
      const sheet=getDBSheet(name);
      if(sheet.getMaxColumns()<col)sheet.insertColumnsAfter(sheet.getMaxColumns(),col-sheet.getMaxColumns());
      sheet.getRange(1,col).setValue("archived_at").setBackground("#14243D").setFontColor("#FFFFFF").setFontWeight("bold");
      sheet.setColumnWidth(col,150);
    }
    SpreadsheetApp.flush();
  });
  Logger.log("품목 및 BOM 보관 열 준비 완료 (기존 데이터 유지)");
}
function erpArchiveTime_(){return Utilities.formatDate(new Date(),"Asia/Seoul","yyyy-MM-dd");}
function erpSetItemArchive_(d,archive){
  const id=erpText_(d.id,"품목코드",true,100),table=erpRows_("ITEMS",14);
  const row=table.rows.find(r=>String(r.v[0])===id);
  if(!row)throw new Error("품목을 찾을 수 없습니다.");
  if(archive&&!row.v[13])table.sheet.getRange(row.row,14,1,1).setValues([[erpArchiveTime_()]]);
  if(!archive&&row.v[13])table.sheet.getRange(row.row,14,1,1).setValues([[""]]);
  SpreadsheetApp.flush();return {id};
}
function erpSetBomArchive_(d,archive){
  const id=erpText_(d.id,"BOM 코드",true,100),table=erpRows_("BOM",4);
  const row=table.rows.find(r=>String(r.v[0])===id);
  if(!row)throw new Error("BOM을 찾을 수 없습니다.");
  if(archive&&!row.v[3])table.sheet.getRange(row.row,4,1,1).setValues([[erpArchiveTime_()]]);
  if(!archive&&row.v[3]){
    const old=erpGetBoms_().find(b=>b.id===id);
    erpBomInput_(old); // Validate active items and no cyclic relationships before restoring.
    table.sheet.getRange(row.row,4,1,1).setValues([[""]]);
  }
  SpreadsheetApp.flush();return {id};
}
// Preserve the original used BOM and its historical production linkage.
function erpReviseBom_(d){
  const oldId=erpText_(d.oldId,"기존 BOM 코드",true,100),x=erpBomInput_(d,oldId);
  if(x.id===oldId)throw new Error("새 BOM 코드는 기존 코드와 달라야 합니다.");
  const table=erpRows_("BOM",4),detail=erpRows_("BOM_DETAIL",3);
  const old=table.rows.find(r=>String(r.v[0])===oldId);
  if(!old)throw new Error("기존 BOM을 찾을 수 없습니다.");
  const existing=table.rows.find(r=>String(r.v[0])===x.id);
  if(existing){
    const parts=detail.rows.filter(r=>String(r.v[0])===x.id).map(r=>({item:String(r.v[1]),qty:Number(r.v[2])}));
    if(old.v[3]&&String(existing.v[1])===x.product&&erpSameParts_(parts,x.parts))return {id:x.id};
    throw new Error("새 BOM 코드가 이미 존재합니다.");
  }
  if(old.v[3])throw new Error("이미 보관된 BOM입니다. 새 BOM을 등록하세요.");
  if(!erpRows_("PRODUCTION",6).rows.some(r=>String(r.v[2])===oldId))throw new Error("생산 이력이 없는 BOM은 일반 수정 기능을 사용하세요.");
  if(detail.rows.some(r=>String(r.v[0])===x.id))throw new Error("새 BOM의 상세 이력이 이미 존재합니다.");
  erpBatch_([
    erpUpdate_(table.sheet,old.row,4,[erpArchiveTime_()]),
    erpAppend_(table.sheet,[[x.id,x.product,erpArchiveTime_(),""]]),
    erpAppend_(detail.sheet,x.parts.map(p=>[x.id,p.item,p.qty]))
  ]);
  return {id:x.id};
}

// V6: Catalog is a reference, never a stock ledger.
function erpSource_(value) {
  const source=String(value||"직접 등록");
  return ["직접 등록","엑셀 가져오기","KORAIL_DISTRIBUTION_20260928","PPS"].includes(source)?source:"직접 등록";
}
function erpCatalog_(d){
  const query=erpText_(d.query,"검색어",true,100).toLowerCase();
  const page=Math.max(1,Math.min(10000,Math.floor(Number(d.page)||1)));
  const sheet=getDBSheet("PRODUCT_CATALOG"),last=sheet.getLastRow(), size=25;
  const rows=last<2?[]:sheet.getRange(2,1,last-1,7).getDisplayValues();
  let total=0,items=[];
  for(const r of rows){
    if(!r[0]||!r[1]||![r[0],r[1],r[2],r[6]].some(v=>String(v).toLowerCase().includes(query)))continue;
    if(total>=(page-1)*size&&items.length<size)items.push({id:r[0],name:r[1],specification:r[2],barcode:r[6],unit:"개",dataSource:"KORAIL_DISTRIBUTION_20260928"});
    total++;
  }
  return {items,total,page,size};
}
// All or nothing. Duplicate SKU never overwrites; advise a fresh preview after a timeout.
function erpImport_(d){
  if(!Array.isArray(d.items)||!d.items.length||d.items.length>200)throw Error("한 번에 1~200개 품목을 등록하세요.");
  const table=erpRows_("ITEMS",14),seen=new Set(table.rows.map(r=>String(r.v[0]))),rows=[],errors=[];
  d.items.forEach((item,index)=>{
    try{
      const x=erpItemInput_(item),stock=erpRound_(erpNumber_(item.stock,"초기 재고",false));
      if(seen.has(x.id))throw Error("중복 품목코드: "+x.id);
      seen.add(x.id);
      rows.push([x.id,x.name,x.category,x.barcode,x.specification,x.unit,stock,x.min,x.cost,x.salePrice,x.location,"엑셀 가져오기",erpArchiveTime_(),""]);
    }catch(e){errors.push({row:index+2,message:e.message});}
  });
  if(errors.length)return {count:0,errors};
  erpBatch_([erpAppend_(table.sheet,rows)]);
  return {count:rows.length,errors:[]};
}
const ERP_INDUSTRIES_={retail:"도소매 · 유통",food:"음식점 · 카페",manufacturing:"제조 · 가공",service:"서비스 · 기타"};
function erpSettings_(){
  const b=erpRows_("BUSINESS",4).rows[0]?.v||[], settings=erpRows_("SETTINGS",2).rows;
  const get=k=>String(settings.find(r=>String(r.v[0])===k)?.v[1]||"");
  const mode=get("flow_erp_industry_mode");
  return {businessName:String(b[1]||""),industryCode:String(b[2]||""),industryName:String(b[3]||""),industry:ERP_INDUSTRIES_[mode]?mode:"retail"};
}
function erpSaveSettings_(d){
  const name=erpText_(d.businessName,"사업장명",true,200),industry=erpText_(d.industry,"업종",true,30);
  if(!Object.prototype.hasOwnProperty.call(ERP_INDUSTRIES_,industry))throw Error("업종 설정을 확인하세요.");
  const code=erpText_(d.industryCode,"공공 업종코드",false,30),label=erpText_(d.industryName,"공공 업종명",false,100);
  const b=erpRows_("BUSINESS",4),s=erpRows_("SETTINGS",2),row=b.rows[0],setting=s.rows.find(r=>r.v[0]==="flow_erp_industry_mode");
  const values=[name,code,label];
  erpBatch_([row?erpUpdate_(b.sheet,row.row,2,values):erpAppend_(b.sheet,[["BUS-001",...values]]),setting?erpUpdate_(s.sheet,setting.row,2,[industry]):erpAppend_(s.sheet,[["flow_erp_industry_mode",industry]])]);
  return erpSettings_();
}
function erpPublicJson_(keyName,base,params,post){
  const key=PropertiesService.getScriptProperties().getProperty(keyName);
  if(!key)throw Error(keyName+" 미등록 · Apps Script 스크립트 속성을 확인하세요.");
  let raw=key;try{raw=decodeURIComponent(key)}catch(_){}
  let url=base+"?"+Object.entries({...params,serviceKey:raw}).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");
  let response;
  try{response=UrlFetchApp.fetch(url,post?{method:"post",contentType:"application/json",payload:JSON.stringify(post),muteHttpExceptions:true}:{muteHttpExceptions:true})}
  catch(_){throw Error("공공데이터 연결 실패 · 잠시 후 다시 시도하세요.");}
  if(response.getResponseCode()!==200)throw Error("공공데이터 응답 오류 (HTTP "+response.getResponseCode()+") · 인증/승인 상태를 확인하세요.");
  try{return JSON.parse(response.getContentText())}catch(_){throw Error("공공데이터 JSON 응답이 아닙니다. 서비스 승인 및 명세를 확인하세요.");}
}
function erpCheckPartner_(d){
  const id=erpText_(d.id,"거래처코드",true,100);
  const before=erpLocked_(()=>erpRows_("PARTNERS",9).rows.find(r=>String(r.v[0])===id));
  if(!before)throw Error("거래처를 찾을 수 없습니다.");
  const no=String(before.v[2]).replace(/[-\s]/g,"");
  if(!/^\d{10}$/.test(no))throw Error("사업자번호 10자리를 먼저 등록하세요.");
  const json=erpPublicJson_("NTS_API_KEY","https://api.odcloud.kr/api/nts-businessman/v1/status",{}, {b_no:[no]});
  const row=json.data?.find(r=>String(r.b_no)===no);
  if(json.status_code!=="OK"||!row)throw Error("국세청 상태 조회 실패 · 기존 상태는 변경하지 않았습니다.");
  const status=({"01":"계속사업자","02":"휴업자","03":"폐업자"})[row.b_stt_cd]||(!row.b_stt_cd&&String(row.tax_type).includes("등록되지")?"미등록":"미확인");
  return erpLocked_(()=>{
    const table=erpRows_("PARTNERS",9),found=table.rows.find(r=>String(r.v[0])===id);
    if(!found||String(found.v[2]).replace(/[-\s]/g,"")!==no)throw Error("조회 중 거래처 번호가 변경되었습니다. 다시 조회하세요.");
    if(status!=="미확인")erpBatch_([erpUpdate_(table.sheet,found.row,9,[status])]);
    return {id,status,taxType:String(row.tax_type||"")};
  });
}
function erpIndustries_(){
  const json=erpPublicJson_("SBIZ_API_KEY","https://apis.data.go.kr/B553077/api/open/sdsc2/largeUpjongList",{type:"json"});
  const root=json.response||json,body=root.body;
  if(!["00","0"].includes(String(root.header?.resultCode)))throw Error("소진공 업종 조회 실패 · API 승인을 확인하세요.");
  const list=Array.isArray(body)?body:body?.items?.item||body?.items;
  if(!Array.isArray(list))throw Error("소진공 응답 형식 확인 필요");
  return list.filter(x=>x.indsLclsCd&&x.indsLclsNm).map(x=>({code:String(x.indsLclsCd),name:String(x.indsLclsNm)}));
}
// data.go.kr 15129417: 물품목록정보서비스 / 목록정보(일반검색) 품목 목록 조회.
// Keep the operation property overridable for the approved service; never accept a caller URL.
function erpPps_(d){
  const query=erpText_(d.query,"검색어",true,100),page=Math.max(1,Math.min(10000,Math.floor(Number(d.page)||1)));
  const op=PropertiesService.getScriptProperties().getProperty("PPS_LIST_OPERATION")||"getThngPrdnmLocplcAccotListInfoInfoPrdlstSearch02";
  if(!/^get[A-Za-z0-9_]{1,80}$/.test(op))throw Error("조달청 품목 목록 오퍼레이션을 확인하세요.");
  const params={type:"json",pageNo:page,numOfRows:25};
  if(/^\d{8}$/.test(query))params.prdctIdntNo=query;
  else if(/^\d{10}$/.test(query))params.dtilPrdctClsfcNo=query;
  else params.krnPrdctNm=query;
  const json=erpPublicJson_("PPS_API_KEY","https://apis.data.go.kr/1230000/ao/ThngListInfoService02/"+op,params);
  const root=json.response||json,code=String(root.header?.resultCode);
  if(code==="03")return {page,size:25,total:0,items:[]};
  if(!["00","0"].includes(code))throw Error("조달청 품목 조회 실패 · 승인 서비스, 인증키 및 오퍼레이션을 확인하세요.");
  const list=root.body?.items?.item||root.body?.items||[];
  if(!Array.isArray(list)&&typeof list!=="object")throw Error("조달청 응답 형식 확인 필요");
  const items=(Array.isArray(list)?list:[list]).filter(x=>x&&x.prdctIdntNo&&(x.krnPrdctNm||x.prdctClsfcNoNm))
    .map(x=>({id:"PPS-"+String(x.prdctIdntNo),name:String(x.krnPrdctNm||x.prdctClsfcNoNm),specification:String(x.prdctIdntNoNm||"").slice(0,200),barcode:"",unit:"개",dataSource:"PPS"}));
  return {page,size:25,total:Number(root.body?.totalCount)||items.length,items};
}
// Safe manual check: does not alter any spreadsheet or log an API key.
function testPpsCatalog(){
  const result=erpPps_({query:"사무용의자",page:1});
  Logger.log("조달청 접속 성공 · 결과 "+result.total+"건 · 첫 페이지 "+result.items.length+"건");
}
