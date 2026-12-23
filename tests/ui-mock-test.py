from playwright.sync_api import sync_playwright,expect
from openpyxl import Workbook
import tempfile,os,json
td=tempfile.mkdtemp()
wb=Workbook(); ws=wb.active;ws.append(['품목코드','품목명','현재재고','바코드']);ws.append(['XL-001','엑셀 테스트',3,'000012']); fn=os.path.join(td,'test.xlsx');wb.save(fn)
data={'items':[],'moves':[],'partners':[{'id':'V-1','name':'가상 거래처','businessNumber':'0000000000','type':'매입','businessStatus':'미확인'}],'orders':[],'boms':[],'production':[]}
setting={'businessName':'테스트 상점','industry':'retail','industryCode':'','industryName':''}
calls=[]
def route(r):
 req=r.request.post_data_json; a=req['action'];d=req.get('data') or {};calls.append((a,d))
 if a=='inventory.snapshot': result=data
 elif a=='settings.get': result=setting
 elif a=='catalog.search': result={'items':[{'id':'0001','name':'가상 원두','specification':'1kg','barcode':'00123','unit':'개','dataSource':'KORAIL_DISTRIBUTION_20260928'}],'total':1,'page':1,'size':25}
 elif a=='items.create':
  data['items'].append({**d,'archivedAt':'','createdAt':'2026-12-22'});result={'id':d['id']}
 elif a in ['items.archive','items.restore']:
  item=next(x for x in data['items'] if x['id']==d['id']);item['archivedAt']='2026-12-22' if a=='items.archive' else '';result={'id':d['id']}
 elif a=='items.import':
  data['items'].extend({**x,'archivedAt':'','createdAt':'2026-12-22'} for x in d['items']);result={'count':len(d['items']),'errors':[]}
 elif a=='public.industries':result=[{'code':'I2','name':'음식'}]
 elif a=='settings.save':setting.update(d);result=setting
 elif a=='partners.status':data['partners'][0]['businessStatus']='계속사업자';result={'id':d['id'],'status':'계속사업자','taxType':'일반과세자'}
 else: raise RuntimeError(a)
 r.fulfill(json={'success':True,'data':result})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('FLOW_BROWSER_PATH'),headless=True,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':900}); errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('**/api/erp',route)
 page.goto(os.environ.get('FLOW_TEST_URL','http://127.0.0.1:5173'))
 expect(page.get_by_text('Sheets 연결됨',exact=True)).to_be_visible()
 page.get_by_role('button',name='품목 관리',exact=True).click()
 page.get_by_role('button',name='공공데이터 검색').click()
 page.get_by_label('공공상품 검색어').fill('원두')
 page.get_by_role('button',name='검색',exact=True).click()
 page.get_by_role('button',name='선택 등록').click()
 expect(page.locator('input[name=id]')).to_have_value('0001')
 expect(page.locator('input[name=barcode]')).to_have_value('00123')
 page.get_by_role('button',name='Google Sheets에 저장').click()
 expect(page.get_by_text('품목 등록 완료',exact=True)).to_be_visible()
 assert data['items'][0]['dataSource']=='KORAIL_DISTRIBUTION_20260928'
 page.get_by_role('button',name='엑셀 가져오기',exact=True).click()
 page.get_by_label('Excel CSV 파일 선택').set_input_files(fn)
 expect(page.get_by_text('전체 1행 · 정상 1행 · 오류 0행')).to_be_visible()
 page.once('dialog',lambda d:d.accept())
 page.get_by_role('button',name='1개 품목 등록').click()
 expect(page.get_by_text('품목 일괄 등록 완료',exact=True)).to_be_visible()
 assert data['items'][-1]['barcode']=='000012'
 page.get_by_label('Excel CSV 파일 선택').set_input_files(fn)
 expect(page.get_by_text('전체 1행 · 정상 0행 · 오류 1행')).to_be_visible()
 expect(page.get_by_role('button',name='1개 품목 등록')).to_be_disabled()
 csv=os.path.join(td,'test.csv')
 with open(csv,'w',encoding='cp949') as f:f.write('품목코드,품목명,현재재고,바코드\nCSV-001,한글 상품,2,00007\n')
 page.get_by_label('Excel CSV 파일 선택').set_input_files(csv)
 expect(page.get_by_text('전체 1행 · 정상 1행 · 오류 0행')).to_be_visible()
 page.once('dialog',lambda d:d.accept())
 page.get_by_role('button',name='1개 품목 등록').click()
 expect(page.get_by_text('품목 일괄 등록 완료',exact=True)).to_be_visible()
 expect(page.get_by_text('Sheets 연결됨',exact=True)).to_be_visible()
 assert data['items'][-1]['barcode']=='00007'
 page.get_by_role('button',name='거래처 관리',exact=True).click()
 page.get_by_role('button',name='상태 조회').click()
 page.get_by_role('button',name='조회 및 반영').click()
 expect(page.get_by_text('계속사업자',exact=True)).to_be_visible()
 page.get_by_role('button',name='환경 설정',exact=True).click()
 page.get_by_role('button',name='소진공 업종 조회').click()
 page.get_by_label('공공 업종 선택').select_option('I2')
 page.get_by_role('button',name='설정 저장').click()
 expect(page.get_by_role('button',name='레시피 · 생산관리')).to_be_visible()
 page.reload()
 expect(page.get_by_role('button',name='레시피 · 생산관리')).to_be_visible()
 page.get_by_role('button',name='품목 관리',exact=True).click()
 page.get_by_role('button',name='공공데이터 검색').click()
 page.get_by_label('공공상품 검색어').fill('원두')
 page.get_by_role('button',name='검색',exact=True).click()
 expect(page.get_by_text('검색 결과 1건 · 1페이지')).to_be_visible()
 page.get_by_role('button',name='재고 보고서',exact=True).click()
 expect(page.get_by_text('재고 평가 내역',exact=True)).to_be_visible()
 page.get_by_label('보고서 품목 검색').fill('엑셀 테스트')
 expect(page.get_by_role('cell',name='XL-001',exact=True)).to_be_visible()
 with page.expect_download() as report:
  page.get_by_role('button',name='CSV 다운로드').click()
 assert report.value.suggested_filename.startswith('FLOW_inventory_')
 page.get_by_role('button',name='부족 재고 · 발주 제안').click()
 expect(page.get_by_text('부족 재고 및 구매 검토',exact=True)).to_be_visible()
 page.get_by_role('button',name='입출고 기간 조회').click()
 page.get_by_label('조회 시작일').fill('2026-12-31')
 page.get_by_label('조회 종료일').fill('2026-12-22')
 expect(page.get_by_text('시작일이 종료일보다 늦습니다.')).to_be_visible()
 page.get_by_role('button',name='품목 관리',exact=True).click()
 page.get_by_role('row').filter(has=page.get_by_role('cell',name='XL-001',exact=True)).get_by_role('button',name='보관').click()
 page.get_by_role('button',name='보관 처리',exact=True).click()
 page.get_by_role('button',name='확인 · 실행',exact=True).click()
 expect(page.get_by_role('heading',name='보관함',exact=True)).to_be_visible()
 page.get_by_role('row').filter(has=page.get_by_role('cell',name='XL-001',exact=True)).get_by_role('button',name='복원').click()
 page.get_by_role('dialog').get_by_role('button',name='복원',exact=True).click()
 page.get_by_role('button',name='확인 · 실행',exact=True).click()
 expect(page.get_by_text('표시할 데이터가 없습니다.',exact=True)).to_be_visible()
 n_calls=len(calls)
 page.get_by_role('button',name='사용 안내 · 가상 실습',exact=True).click()
 expect(page.get_by_role('heading',name='실제로 눌러보며 배우는 재고관리')).to_be_visible()
 page.get_by_role('button',name='첫 실습 시작',exact=True).click()
 page.get_by_role('button',name='품목 등록',exact=True).click()
 page.locator('input[name=id]').fill('EDU-001')
 page.locator('input[name=name]').fill('실습 테스트')
 page.get_by_role('dialog').get_by_role('button',name='저장',exact=True).click()
 expect(page.get_by_role('button',name='다음 단원',exact=True)).to_be_visible()
 expect(page.get_by_role('region',name='단계별 실습 안내')).to_have_count(0)
 page.get_by_role('button',name='다음 단원',exact=True).click()
 expect(page.get_by_role('region',name='단계별 실습 안내')).to_be_visible()
 page.get_by_role('region',name='단계별 실습 안내').get_by_role('button',name='안내 종료').click()
 assert len(calls)==n_calls

 page.get_by_role('button',name='재고 보고서',exact=True).click()
 expect(page.get_by_text('체험용 가상 데이터 기준 · 브라우저 저장소')).to_be_visible()
 page.set_viewport_size({'width':390,'height':844})
 page.get_by_role('button',name='메뉴',exact=True).click()
 expect(page.get_by_role('button',name='메뉴 닫기')).to_be_visible()
 page.get_by_role('button',name='메뉴 닫기').click()
 if os.environ.get('FLOW_TEST_SCREENSHOT'): page.screenshot(path=os.environ['FLOW_TEST_SCREENSHOT'])
 assert not errors,errors
 print('PASS: mocked browser catalog select/save, XLSX/CP949 CSV imports and duplicate validation with leading zeros, partner status, industry lookup/save/reload; no uncaught errors')
 b.close()
