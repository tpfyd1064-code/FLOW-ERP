# FLOW ERP 미니프로젝트 개발 기록 및 인수인계

- 최초 작성: 2026-12-18 (금), 한국시간
- 최신 갱신: 2026-12-22 (화), V6.0 통합 업데이트 (13장 참조)
- 프로젝트 시작: 2026-12-17 (목)
- 중간발표: 2026-12-23 (수)
- 최종평가: 2026-12-30 (수)
- 현재 최신 소스: V6.0 (아래 V5.1 기록은 기존 이력 보존용)
- 목적: 새 대화나 다음 개발 작업에서 기존 기능·데이터·결정 사항을 놓치지 않고 이어서 개발하기 위한 체크포인트.

## 1. 프로젝트 주제 및 목표

**FLOW ERP — 공공데이터 기반 범용 소상공인 재고·구매·생산관리 웹 시스템**

도소매·유통, 음식점·카페, 제조·가공, 서비스·기타 업종에서 공통으로 사용하는 품목·재고·입출고·거래처·발주 업무를 하나의 웹 시스템으로 관리한다. 제조·가공 및 음식점·카페는 자재명세서(BOM) 또는 레시피와 생산관리 기능을 사용하도록 메뉴를 구성한다. 공공데이터 상품 정보를 이용해 품목 등록의 반복 입력을 줄이고, 사업자 상태 및 업종 분류 조회를 지원하는 것을 목표로 한다.

- 기업용 네이비·화이트 디자인, 한국어 UI
- 실제 작동하는 웹 앱을 최종 목표로 함. 별도 재디자인보다 최초 프로토타입을 React로 이전해 개발 일정 단축.
- 데이터베이스와 외부 API를 실제 연동하되 시연용 재고, 테스트 거래처, 거래 내역은 가상 데이터로 구분.
- 기능 완성과 함께 사용자 편의성, 오류 안내, 이력 보존, 디자인 세부 완성도를 향상.
- 초기 프로토타입: https://flow-erp-inventory.stripedfawn3.chatgpt.site/ (로컬 가상 데이터 기반 별도 참고 사이트; 현재 개발한 React 앱과 동일한 실제 DB가 연결된 사이트가 아님)

## 2. 기술 스택 및 시스템 구조

| 영역 | 기술 | 역할 |
|---|---|---|
| 개발 환경 | Windows, VS Code, Node.js/npm | 로컬 개발 |
| 프런트엔드 | React + Vite, JavaScript/JSX, CSS | 화면·상태·사용자 이벤트 |
| 로컬 중계 | Vite 개발 서버 middleware | 동일 출처 /api/erp, 인증키를 서버 쪽에서 붙여 GAS 호출 |
| 백엔드 | Google Apps Script (GAS) | 인증, 요청 분기, 업무 검증, Sheets 읽기/쓰기, 향후 공공 API 호출 |
| DB | Google Sheets, FLOW_ERP_DB | ERP 업무 데이터 및 상품 카탈로그 |
| 고급 서비스 | Google Sheets API v4 (식별자 Sheets) | batchUpdate를 이용한 여러 데이터 동시 변경 |
| 외부 데이터 | 공공데이터포털 CSV/OpenAPI | 상품 등록 보조, 사업자 조회, 업종 분류 |

실제 개발 흐름:

```text
React (localhost:5173)
  -> POST /api/erp
  -> Vite middleware (로컬 Node 서버, 토큰 추가)
  -> GAS 웹 앱 /exec, doPost()
  -> Router.gs의 action 분기 + 업무 검증
  -> Google Sheets 읽기/쓰기 / Sheets 고급 서비스 batchUpdate
  -> JSON 응답 -> React 데이터 갱신
```

외부 공공데이터 API의 비밀키도 GAS에서만 사용하도록 구현 예정. 현재 방식은 로컬 개발용 중계 서버이며, 정적 프런트엔드만 배포하면 이 중계 기능은 제공되지 않는다. 실제 서비스로 공개할 경우 별도의 사용자 로그인·권한·운영용 중계 서버가 필요하다.

## 3. 개발 이력 및 검증 상태

| 버전 | 개발 내용 | 확인 상태 |
|---|---|---|
| V1 | 기존 프로토타입 CSS/레이아웃 및 업무 로직을 React로 이전. 가상 데이터, 로컬 저장 모드 | 사용자 실행 화면 확인 |
| V2 | GAS Router, Vite 로컬 API 중계, 실제 ITEMS 목록 조회·신규 등록; 가상 데이터 모드 분리 | 사용자 체크리스트 5/5 확인 |
| V3 | 실제 품목 수정/삭제, 입출고, 재고 초과 방지, 중복 요청 방지, 대시보드 입출고 그래프 | 사용자 확인 완료 |
| V4 | 거래처 CRUD, 매입/매출 구분, 발주 등록·취소 및 전량 입고, 발주/입고/재고 자동 연계 | 사용자 ‘체크리스트 다 이상 없이 확인 완료’ |
| V5 | BOM CRUD, 직접 자재 소요량 미리보기, 원재료 차감·완제품 입고·생산 기록 및 중복 생산 방지 | 사용자 주요 기능 확인; 마지막 수정·삭제 제한에 관한 개선 요구 |
| V5.1 | 수정/삭제 추가 확인, 재고 표시 안내, 품목 보관·복원, 생산 이력이 있는 BOM의 새 버전 생성 및 보관·복원 | 모의 회귀 테스트 통과; 사용자가 API 응답 success=true, version=5.1 화면 확인. **실제 V5.1 UI 체크리스트 확인은 아직 미보고** |
| V6 | 엑셀/CSV 실제 일괄 등록, 공공 상품 카탈로그 검색·등록, 공공 API 연동 | 미완료, 다음 개발 작업 |
| V7 | 업종별 자동 메뉴 및 사업장/환경 설정의 실제 저장 | 미완료 |
| V8 | 편의성·디자인·응답성·오류 개선, 통합 시나리오 테스트 | 미완료 |

주의: 위의 ‘사용자 확인’은 사용자 보고에 근거한다. 모의 테스트는 실제 Google 계정의 서버나 브라우저 시연 전체에 대한 독립적 검증이 아니다. 현재 공개한 GAS doGet 응답은 배포 상태만 증명한다.

### 현재 소스 패키지

- 최신: `FLOW_ERP_V5_1_UX.zip`
- 이전: `FLOW_ERP_V5_BOM.zip`, `FLOW_ERP_V4_PURCHASE.zip`, `FLOW_ERP_V3_INVENTORY.zip`, `FLOW_ERP_V2_SHEETS.zip`, `FLOW_ERP_REACT_V1.zip`
- 위 ZIP은 기존 프로젝트 덮어쓰기용 업데이트 패치. V5.1 ZIP만으로 빈 폴더에 완전한 Vite 프로젝트를 생성하지는 않는다. V1 및 V2로 설치한 기반 파일과 package.json, vite.config.js, CSS 등을 유지해야 한다.
- 최종 평가 전에는 인증키와 비공개 데이터가 제외된 완전한 프로젝트 ZIP 및 설치 README를 별도로 준비한다.

## 4. 로컬 프로젝트 구조와 실행

경로: `D:\report\FLOW_ERP\flow-erp`

```text
flow-erp/
  src/
    App.jsx         # 화면, 업무 모달, 실제 Sheets/가상 모드
    App.css         # 프로토타입 네이비·화이트 디자인
    index.css       # 기본 CSS
    main.jsx        # React 시작
    store.js        # 가상 데이터 및 로컬 도메인 로직
    import.js       # CSV/XLSX 파일 읽기, CSV 내보내기 (실제 서버 등록은 V6)
    api.js          # 실제 API 요청 함수
  server/
    erpProxy.js     # Vite 로컬 API 중계
  apps-script/
    Router.gs       # GAS 편집기에 복사할 현재 백엔드 소스
  tests/
    router-test.cjs # 모의 Apps Script/회귀 테스트
  index.html
  vite.config.js
  package.json
  .env.local       # 개인 환경설정, 배포물 및 Git에서 제외
  .gitignore
```

실행: 프로젝트 폴더에서 `npm run dev`, 터미널에 표시된 주소(보통 http://localhost:5173/) 접속. 서버 종료는 Ctrl+C. 기존 Vite 서버에 추가 npm 패키지를 요청하지 않았음.

`.env.local`의 변수명만 기록:

```dotenv
GAS_API_URL=https://script.google.com/macros/s/<기존_배포_ID>/exec
ERP_API_TOKEN=<개인_인증키>
```

실제 값은 이 문서 및 공유/발표 파일에 포함하지 않는다. `VITE_` 접두사를 비밀키에 붙이지 않는다. `.gitignore`에 `*.local`이 포함되어야 한다. 브라우저에 보이는 script.googleusercontent.com 주소는 일회성 리디렉션 응답으로, 환경변수에 넣지 않는다.

## 5. Apps Script 구성 및 업데이트 방법

기존 파일:
- `Code.gs`: initializeDatabase(), 시트 초기 헤더 및 SPREADSHEET_ID 등록
- `Database.gs`: getDatabase(), getDBSheet(), testDatabase(), testApiKeys()
- `Catalog.gs`: 기존 카탈로그 조회/테스트 코드 (다음 작업에서 실제 함수 및 반환 구조 확인 필요)
- `PublicAPI.gs`: API 키 조회 및 외부 API 테스트 코드 (다음 작업에서 실제 호출함수/경로 확인 필요)
- `Router.gs`: 연결 인증, doGet/doPost, 품목·입출고·거래처·발주·BOM·생산 및 V5.1 보관/복원 업무 처리

스크립트 속성 이름: SPREADSHEET_ID, ERP_API_TOKEN, PPS_API_KEY, NTS_API_KEY, SBIZ_API_KEY. 값은 기록하지 않는다.

업데이트 순서:
1. Vite를 Ctrl+C로 종료하고 새 패치 ZIP을 기존 프로젝트에 풀어 변경 파일만 덮어쓰기.
2. 로컬 apps-script/Router.gs 내용을 GAS 편집기의 기존 Router.gs에 전부 복사하고 저장. 나머지 기존 코드/시트/키 보존.
3. V5.1 최초 적용 시 `setupArchiveColumns()` 1회 실행. ITEMS N열과 BOM D열에 archived_at 헤더를 추가한다. 기존 데이터가 다른 용도로 사용 중이면 작업 중단 후 검토한다.
4. `testErpRouter()` 실행. 품목/입출고/거래처/발주/BOM/생산 조회 및 Google Sheets API 서비스 연결 로그 확인.
5. 배포 > 배포 관리 > 기존 배포 편집 > 새 버전 > 배포. 기존 /exec 주소 유지.
6. /exec GET 응답 확인. 현재 기준 success=true, message=FLOW ERP API Server, version=5.1.
7. `npm run dev` 실행 및 실제 UI 체크리스트 완료.

GAS 편집기 서비스에 Google Sheets API v4, 식별자 Sheets 등록은 V3에서 이미 완료. 재등록할 필요 없음. 배포 버전 번호와 프로그램의 version 문자열은 서로 다를 수 있다.

## 6. Google Sheets 데이터베이스 (10개 시트)

| 시트 | 역할 | 주요 헤더 |
|---|---|---|
| ITEMS | 품목 및 현재 재고 | item_id, item_name, category, barcode, specification, unit, stock, safety_stock, purchase_price, sale_price, location, data_source, created_at, archived_at(V5.1 추가) |
| MOVEMENTS | 입출고 이력 | movement_id, date, item_id, type, quantity, partner_id, reference_id, memo |
| ORDERS | 구매 발주 | order_id, order_date, partner_id, item_id, quantity, unit_price, status |
| PARTNERS | 거래처 | partner_id, partner_name, business_number, type, representative, phone, email, address, business_status |
| BOM | 자재명세서 헤더 | bom_id, product_id, created_at, archived_at(V5.1 추가) |
| BOM_DETAIL | 단위 생산당 소요 자재 | bom_id, material_id, quantity |
| PRODUCTION | 생산 기록 | production_id, date, bom_id, product_id, quantity, status |
| BUSINESS | 사업장 설정 | business_id, business_name, industry_code, industry_name |
| SETTINGS | 키-값 환경 설정 | setting_key, setting_value |
| PRODUCT_CATALOG | 공공 상품 마스터 | source_item_code, item_name, specification, category_major_code, category_middle_code, category_minor_code, barcode, box_quantity, case_quantity, tax_category_code, private_brand, sale_start_date, data_source |

키 관계: ITEMS.item_id는 MOVEMENTS·ORDERS·BOM(product_id)·BOM_DETAIL(material_id)·PRODUCTION과 연결. PARTNERS.partner_id는 MOVEMENTS·ORDERS와 연결. BOM.bom_id는 BOM_DETAIL·PRODUCTION과 연결. MOVEMENTS.reference_id는 발주/생산 같은 원인 업무의 식별자를 보존한다.

## 7. 실제 공공데이터 및 활용 계획

기준일: 2026-12-18. 공공데이터포털 상세 링크로 공식 데이터명 확인. 실제 이용 상태와 계획은 반드시 구분한다.

| 데이터 | 기관 | 형식 | 상태 | 활용 |
|---|---|---|---|---|
| 코레일유통(주)_역사내 편의점 취급상품 목록_20260928 | 코레일유통(주) | CSV | 다운로드 및 가공, PRODUCT_CATALOG 시트 등록 완료 보고 | 상품코드·품명·규격·바코드·분류 검색 및 품목 등록 보조(V6 UI 연동 예정) |
| 국세청_사업자등록정보 진위확인 및 상태조회 서비스 | 국세청 | OpenAPI | 신청 승인, 테스트 번호에 JSON 응답 확인 | 거래처 영업상태·과세유형 조회(V6 실제 버튼 연결 예정). 현재는 상태조회만 목표 |
| 소상공인시장진흥공단_상가(상권)정보_API | 소상공인시장진흥공단 | OpenAPI | 신청 승인, 업종 대분류 조회 테스트 코드 확인. 실제 응답 및 UI 연동 재검증 필요 | 업종 분류 조회 및 업종별 메뉴 설정 지원 |
| 조달청_물품목록정보서비스 | 조달청 | OpenAPI | PPS_API_KEY 승인 보고. **이 서비스명은 유력 후보로, 실제 활용신청 내역의 데이터명과 대조 필요** | 공산품·자재 품목/규격/분류 검색 및 등록 보조 예정 |

출처:
- 코레일유통 CSV: https://www.data.go.kr/data/15168114/fileData.do
- 국세청: https://www.data.go.kr/data/15081808/openapi.do
- 소상공인시장진흥공단: https://www.data.go.kr/data/15012005/openapi.do
- 조달청 후보: https://www.data.go.kr/data/15129417/openapi.do

### CSV 확인 상세

- 원본 파일: 코레일유통(주)_역사내 편의점 취급상품 목록_20260928.csv
- 가공본: FLOW_ERP_PRODUCT_CATALOG.csv
- 가공 파일에서 데이터 행 **54,501건** 직접 확인 (헤더 제외). data_source 모두 KORAIL_DISTRIBUTION_20260928.
- 원본 인코딩 CP949에서 UTF-8 BOM으로 변환한 내역이 있음. 상품코드·바코드는 문자열로 보존(선행 0 손실 금지).
- 상품코드는 카탈로그의 식별 기준으로 사용. 동일 바코드가 여러 품목에 존재할 수 있으므로 바코드 검색 결과는 목록으로 표시하고 자동으로 단일 항목을 확정하지 않는다.
- 카탈로그는 품목 참고 자료이며 실제 사업장 재고·단가·거래처를 의미하지 않는다. 대량 카탈로그 전체를 ITEMS에 자동 복제하지 말고 필요한 품목만 선택 등록한다.

### API 확인 포인트

- NTS: POST https://api.odcloud.kr/api/nts-businessman/v1/status (serviceKey, b_no 배열); 테스트 번호 응답은 실제 영업 중인 사업자를 확인한 결과가 아닌 연결 시험.
- SBIZ: GET https://apis.data.go.kr/B553077/api/open/sdsc2/largeUpjongList (인증키 및 JSON 형식). 기존 PublicAPI.gs 및 포털 명세 대조 후 연결.
- PPS: 정확한 승인 상세 페이지와 기존 테스트 경로를 먼저 확인하고 실제 API 응답·검색 조건 검증. 위 후보와 다른 API일 가능성을 열어 둔다.
- 키는 서버의 Script Properties에서 읽고 React, Markdown, 발표 자료, 공유 ZIP에 실제 값을 넣지 않는다.

## 8. 업무 규칙 및 UX 결정 사항 (회귀 방지)

- 품목 등록: SKU 고유, 이름 필수, 0 이상 수량·금액, 수식으로 시작하는 텍스트 차단.
- 품목 수정: 재고는 입력창이 아닌 확인용 수량 표시 및 입출고 관리 안내. 상품명 등의 수정 전 확인 팝업. 초기 재고는 신규 품목 등록에서만 입력.
- 품목 삭제: 재고 0이고 연결 이력 없으면 확인 후 영구 삭제. 재고 또는 거래 이력 있으면 보관(논리적 삭제) 후 복원 가능. 보관품목의 재고 자산은 계속 합산. 신규 입출고/발주·BOM 생산에 사용하려면 복원 필요. 기존 발주 입고는 처리 가능.
- 입출고: 서버에서 실제 재고 검증, 음수 재고 금지, 고유 요청 ID와 잠금으로 재전송 대응. 재고/이력 동시 반영.
- 발주: 발주 등록 시 재고 변동 없음. 전량 입고 시 재고 증가, MOVEMENTS 기록, ORDERS 상태 갱신을 한 batchUpdate로 처리. 중복 입고 금지, 취소 후 입고 금지. 매출 전용 거래처는 구매발주 불가.
- 거래처: 이름·구분 및 선택적 사업자번호 형식/중복 검사. 기존 연결 이력이 있는 거래처 영구 삭제 제한은 유지. 실제 국세청 상태 조회는 미연동.
- BOM: 완제품 1단위 기준 자재 소요량, 자재 중복·자기 참조·순환 관계 금지. 생산 이력 있는 BOM 수정 시 새 BOM 버전 생성/기존 보관; 삭제 요청은 보관 및 복원 가능. 과거 생산 이력과 원재료 구성 보존.
- 생산: 원재료 필요량 검증 후 직접 자재 출고 + 완제품 입고 + 생산 이력을 함께 기록. 재료 부족 시 전체 처리 거절. 같은 생산 요청 ID 재전송 중복 방지.
- V5.1: 수정/삭제 최종 확인은 브라우저 기본 확인 팝업. 기업 디자인에 맞는 자체 모달은 추후 개선 가능.
- 실제 Sheets 모드와 기존 가상 모드를 분리. 실제 데이터 연결 실패 시 가상 데이터로 조용히 대체하지 않는다.
- 사업장 업종 선택 메뉴는 현재 화면에서 작동하나 Google Sheets BUSINESS/SETTINGS 실제 저장은 미연동.
- Apps Script 잠금과 Sheets batchUpdate는 앱을 통한 동시 요청의 충돌을 줄이기 위한 것. 직접 시트 편집 및 다른 잠금을 사용하지 않는 스크립트까지 무결성을 보장하지는 못한다.

현재 API action (주요):
items.list, inventory.snapshot, items.create, items.update, items.delete, items.archive, items.restore, movements.create, partners.create, partners.update, partners.delete, orders.create, orders.receive, orders.cancel, bom.create, bom.update, bom.delete, bom.archive, bom.restore, bom.revise, production.create.

## 9. 미완료 체크리스트 및 다음 작업

### V5.1 실제 확인을 먼저 마무리

- [x] V5.1 수정 파일 제공 및 로컬 문법/회귀 모의 테스트
- [x] /exec 응답 version=5.1 및 success=true 사용자 화면 확인
- [ ] setupArchiveColumns 실행 로그와 ITEMS N열/BOM D열 archived_at 확인 (사용자 실제 결과 아직 미보고)
- [ ] testErpRouter 실행 로그 확인
- [ ] 로컬 React 실행: Sheets 연결됨, 품목 수정 시 현재 재고 안내와 최종 확인 팝업
- [ ] FG-TEST-01 등 이력이 있는 품목 보관 후 보관 목록에 표시, 복원
- [ ] 사용한 BOM 수정 시 새 BOM 등록 및 기존 BOM 보관, 과거 생산 기록 유지
- [ ] 보관된 BOM 복원, 재고와 이력 유지 확인

### V6 — 최우선 다음 단계: 엑셀 및 공공데이터

- [ ] 기존 Catalog.gs, PublicAPI.gs 실제 코드 확인 (인증키 값은 받지 않음)
- [ ] 공공데이터포털 활용신청 현황에서 PPS 공식 서비스명/데이터 ID 확인
- [ ] PRODUCT_CATALOG 검색/페이지네이션을 서버에 구현. 54,501건 전체를 React로 전송하지 않음.
- [ ] 품목 관리에서 카탈로그 상품명·코드·바코드 검색 → 선택 → 이름/규격 등 자동 입력 → 사용자 확인 후 등록
- [ ] Excel(.xlsx)·CSV를 PC에서 직접 불러오기, 헤더 매핑/미리보기/형식 검사/중복 검사
- [ ] 검증된 신규 품목의 실제 ITEMS 일괄 등록. 오류 발생 시 행별 안내. 기존 데이터 무단 덮어쓰기 금지.
- [ ] 국세청 API 사업자 상태 조회 버튼 및 PARTNERS 상태 반영 (응답 없는 경우 미확인으로 구분)
- [ ] 조달청 품목 API 검색 호출·응답 검증 및 검색 결과 등록 보조
- [ ] 소진공 업종 분류 조회/설정 보조 연동 (V7과 연결)
- [ ] 모의 회귀 테스트와 사용자 실제 테스트, 가상 데이터 표시 유지

### V7 — 설정 / 업종별 자동 구성

- [ ] BUSINESS, SETTINGS 읽기/쓰기 연동
- [ ] 사업장명, 업종 선택 및 메뉴를 서버 설정으로 저장하여 새로고침 후 유지
- [ ] 도소매·유통 / 음식점·카페 / 제조·가공 / 서비스·기타별 메뉴 확인
- [ ] 기존 사용자가 등록한 이력 보존, 업종 전환으로 데이터 삭제하지 않기

### V8 — 편의성 및 디자인 개선 / 제출 전

- [ ] 수정/삭제 팝업 UX, 버튼 위치, 오류 문구, 입력값 검증 및 로딩 상태
- [ ] 검색·필터·테이블 가로 스크롤, 긴 코드/거래처명 표시, 모바일·다양한 해상도 확인
- [ ] 대시보드 수치 검산, 그래프(혼합 단위 합계 표시) 설명, 발주 상태 동기화
- [ ] 전체 테스트 시나리오, 데이터 백업, 사용자 안내, 예외 상황
- [ ] 키/개인정보 미포함 최종 소스 패키지, README, 발표 자료 및 시연 준비

## 10. 진행 일정 (조정안)

| 날짜 | 목표 | 현재 상태 |
|---|---|---|
| 12/17 목 | 프로젝트 기획, 프로토타입, 공공데이터·API 신청/승인, Sheets 스키마 | 완료 |
| 12/18 금 | React 이전, 실제 Sheets CRUD 및 입출고·발주·BOM, UX V5.1 개선 | V5.1 실제 UI 확인만 남음 |
| 12/19 토 | V6 상품 카탈로그·Excel·API 구현/검증 | 예정 |
| 12/20 일 | V7 환경설정·업종 자동 구성, V6 미완료 보완 | 예정 |
| 12/21 월 | 통합 핵심 기능 테스트, 오류 수정 | 예정 |
| 12/22 화 | 중간발표 스토리 및 시연 준비 | 예정 |
| **12/23 수** | 중간발표 | 예정 |
| 12/24 목~12/26 토 | 피드백·업무 편의성 수정, 추가적인 기능 안정화 | 예정 |
| 12/27 일~12/28 월 | UI/UX 및 디자인 세부 디테일 | 예정 |
| 12/29 화 | 실제 통합 테스트·백업·발표 리허설·최종 제출 준비 | 예정 |
| **12/30 수** | 최종 평가 | 예정 |

중간발표 전에 핵심 기능 개발을 마치는 방향으로 일정 단축. 일정은 목표이며 향후 연동 오류나 검증 결과에 따라 조정한다.

## 11. 제한 및 후속 개선

- 현재 발주는 전량 입고 방식. 부분 입고, 반품, 매입 평균단가 계산, 회계·세금 정산 미구현.
- 현재 생산은 단일 단계 즉시완료 방식. 생산 계획, 재공품, 다단계 자동생산, 제조원가, 생산 취소/반품 미구현.
- 공공 API 요청량, 캐시, 응답 오류, 데이터 갱신 방식은 V6 구현 때 검토.
- 실제 상품 자료와 시연용 거래 데이터를 혼동하지 않도록 출처 및 가상 여부 표시.
- 앱의 공개 배포/멀티 사용자 인증은 별도 설계. 기존 로컬 구성을 무인증 공개 서버로 전환하지 말 것.
- 제출 TXT의 조달청 데이터명 확인 필요 표시를 실제 활용신청 목록과 대조하여 수정하고, V6 완료 후 실제 연동 상태를 갱신할 것.

## 12. 다음 대화 시작 시 인수인계 요청 예시

“FLOW ERP 개발 기록을 기준으로 이어서 진행하자. 현재 V5.1이며 Google Sheets에 기존 데이터와 인증키가 구성되어 있다. 먼저 V5.1 실제 보관·복원·BOM 버전 변경 확인 여부를 점검한 뒤 V6를 진행해 줘. 기존 디자인, 데이터베이스, .env.local, Apps Script의 기존 파일/배포 URL 및 인증키를 유지하고, 최신 패치 위에 변경사항을 적용해. 다음 개발 목표는 PRODUCT_CATALOG 검색·선택 등록, PC Excel/CSV 일괄 등록, 국세청·조달청·소진공 API 연동이다. 공공데이터 API의 정확한 승인 내역과 기존 함수는 확인한 다음 작업하고, 실제 테스트 여부를 명확히 구분해.”

---

## 13. 2026-12-22 개발 갱신 — V6.0 통합 기능 구현 (이 항목이 기존 계획보다 우선)

### 개발 결과
- [x] 첨부 V5.1 React/Router 기반 소스 확인 및 보존.
- [x] PRODUCT_CATALOG 서버 검색 및 25개 단위 페이지, 상품명/코드/규격/바코드 검색, 선택 품목 입력 자동 채움, 출처 저장. 54,501건은 시트에 등록됐다는 기존 보고를 유지하며 이번에는 실제 시트 전체를 독립 재검증하지 않음.
- [x] PC XLSX 첫 시트, UTF-8 및 CP949 CSV 직접 가져오기, 한글/영문/DB 헤더 자동 매핑, 최대 200행 미리보기 및 오류 표시, 중복 검사, 잠금과 단일 batchUpdate로 전체 등록 또는 전체 거절. 수식 셀 거절, 선행 0은 텍스트 입력에서 보존.
- [x] 국세청 사업자 상태 조회: 저장된 사업자번호로 상태 요청, 정상 처리 시 PARTNERS에 반영; 오류 시 기존 값 유지. 진위확인과는 다름.
- [x] 소진공 업종 대분류 조회와 사업장 설정 연동. 업종 추천 매핑은 참고이며 사용자가 직접 변경 가능. BUSINESS 첫 행과 SETTINGS flow_erp_industry_mode 키 저장.
- [x] 기존 UI 안에서 수정/삭제 경고 확인 표시, 출처 표시, 기존 네이비/화이트 디자인 유지.
- [x] 기존 기능 전체 회귀 테스트 및 새 기능 모의 테스트 통과, npm build 성공, lint 오류 0 (기존 JSX key 및 hook 등 경고 존재).
- [x] 모의 API 브라우저 테스트: 상품 선택에서 등록, XLSX 및 CP949 CSV 업로드, 선행 0 유지, 중복 차단, 거래처 상태, 업종 저장과 새로고침 유지. 실제 API를 호출한 결과가 아님.
- [ ] 사용자 계정에서 기존 V5.1 보관/복원 검증 및 실제 V6.0 기능 연결 확인.
- [ ] 조달청 API는 사용자 요청으로 확인 보류. 후보 서비스(15129417)의 어댑터는 포함되었으나 정확한 승인 서비스와 오퍼레이션명, 응답 형식 검증 이후에만 사용. PPS_LIST_OPERATION을 임의로 기입하지 않음.

### 설치 절차
1. 기존 로컬 폴더와 시트 백업. ZIP 안의 flow-erp 폴더 내용을 기존 프로젝트에 덮어쓰기. .env.local은 기존 것을 유지. 이 패키지에는 실제 키/업무 데이터/원본 CSV/node_modules 제외.
2. Apps Script Router.gs 전체 교체, 기존 Code.gs/Database.gs/Catalog.gs/PublicAPI.gs 및 Script Properties 유지.
3. setupArchiveColumns 실행(기존 헤더 유지) 및 testErpRouter 실행. 기존 배포 관리에서 새 버전 배포 후 GET version 6.0 확인. URL 유지.
4. npm ci, npm run dev. 로컬 Vite 중계 사용. 정적 dist 배포만으로는 실제 Sheets API가 작동하지 않음.
5. README 실제 연결 테스트 체크리스트 확인. 초기 기능 완료 목표는 12/22, 중간발표 12/23, 최종평가 12/30 유지.

### 테스트 결론
Google Sheets/GAS/외부 OpenAPI 실계정에 접근하거나 쓰기 작업을 하지 않았다. Mock 기반 기능 통합은 확인했으며 실제 접속 및 권한/응답/54,501행 검색 시간은 사용자 PC에서 확인 필요. 배포 전 비공개 저장소와 가상 시연 데이터 사용 권장. 시스템은 단일 사업장 로컬 개발 시연용으로 공개 운영용 인증 시스템은 별도 필요.
