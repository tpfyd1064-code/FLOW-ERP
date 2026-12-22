// React sends business data only. The server relay adds the private token.
async function request(action, data) {
  const response = await fetch('/api/erp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, data }),
    signal: AbortSignal.timeout(55000)
  });
  if(response.status===401&&import.meta.env.PROD)window.dispatchEvent(new Event('flow-session-expired'));
  let result;
  try { result = await response.json(); }
  catch { throw new Error('API 서버에 연결할 수 없습니다. 개발 서버 또는 Vercel 배포 상태를 확인하세요.'); }
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'API 요청 중 오류가 발생했습니다.');
  }
  return result.data;
}
export async function listItems() {
  const items = await request('items.list');
  if (!Array.isArray(items)) throw new Error('서버의 품목 목록 형식이 올바르지 않습니다.');
  return items;
}
export async function createItem(item) {
  const result = await request('items.create', item);
  if (!result || result.id !== item.id) throw new Error('저장 응답을 확인하지 못했습니다. 새로고침 후 등록 여부를 확인하세요.');
  return result;
}

export async function inventorySnapshot() {
  const data = await request('inventory.snapshot');
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.moves) || !Array.isArray(data.partners) || !Array.isArray(data.orders) || !Array.isArray(data.boms) || !Array.isArray(data.production))
    throw new Error('서버의 재고 데이터 형식을 확인하세요.');
  return data;
}
async function write(action, data) {
  const result = await request(action, data);
  if (!result || result.id !== data.id) throw new Error('저장 응답을 확인하지 못했습니다. 목록을 다시 조회하세요.');
  return result;
}
export const updateItem = data => write('items.update', data);
export const deleteItem = id => write('items.delete', {id});
export const createMovement = data => write('movements.create', data);

export const createPartner = data => write('partners.create', data);
export const updatePartner = data => write('partners.update', data);
export const deletePartner = id => write('partners.delete', {id});
export const createOrder = data => write('orders.create', data);
export const receiveOrder = id => write('orders.receive', {id});
export const cancelOrder = id => write('orders.cancel', {id});

export const createBom = data => write('bom.create', data);
export const updateBom = data => write('bom.update', data);
export const deleteBom = id => write('bom.delete', {id});
export const createProduction = data => write('production.create', data);

export const archiveItem = id => write('items.archive', {id});
export const restoreItem = id => write('items.restore', {id});
export const archiveBom = id => write('bom.archive', {id});
export const restoreBom = id => write('bom.restore', {id});
export const reviseBom = data => write('bom.revise', data);
export const searchCatalog = (query,page=1,source='catalog') => request(source==='pps'?'public.pps':'catalog.search',{query,page});
export const importItems = items => request('items.import',{items});
export const getSettings = () => request('settings.get');
export const saveSettings = data => request('settings.save',data);
export const checkPartner = id => request('partners.status',{id});
export const listPublicIndustries = () => request('public.industries');
