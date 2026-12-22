# FLOW ERP V8.0 — 공공데이터 기반 범용 소상공인 재고관리

React / Vite + 로컬 API 중계 + Google Apps Script + Google Sheets. 개인 PC 실습용이며 공개 다중 사용자 운영 서비스는 아닙니다.

## V8.0 최종 배포
- Vercel Functions: /api/erp 실제 업무 중계, /api/session 관리자 인증. 공개 사이트 기본 화면은 가상 실습입니다.
- 실제 업무는 서명된 HttpOnly Secure SameSite 세션 인증 후만 이용합니다. 단일 관리자용 시연 버전입니다.
- 조달청 물품목록정보서비스(15129417) 품목 목록 검색 및 품목코드/출처 등록. 사용자 제공 활용신청 화면에서 해당 서비스와 상세기능 승인 확인(실제 인증 호출은 미확인).
- V8.0부터 Router.gs를 교체하고 기존 배포를 새 버전으로 업데이트해야 합니다. Google Sheets 스키마 변경 없음.
- 세부 설치/환경변수/배포 절차는 docs/FLOW_ERP_V8_DEPLOYMENT.md 참고.

## 실행 (기존 프로젝트 사용자)

1. 기존 폴더와 Google Sheets를 백업합니다.
2. 기존 `.env.local`은 보존하고 ZIP의 `flow-erp` 내부 파일을 기존 `D:\report\FLOW_ERP\flow-erp` 폴더에 덮어씁니다. 이중 폴더를 만들지 마세요.
3. GAS V6.0을 적용한 경우 V8.0 Router.gs 교체 및 새 버전 배포가 필요합니다(스키마 변경 없음). 상세 배포 문서 참고.
4. GAS V5.1 이하라면 아래의 서버 업그레이드를 먼저 완료합니다.
5. VS Code PowerShell에서 기존 개발 서버를 Ctrl+C로 종료한 다음 아래 명령을 순서대로 실행합니다.

```powershell
cd D:\report\FLOW_ERP\flow-erp
npm ci
npm run dev
```

브라우저 http://localhost:5173 에서 사용합니다. npm ci가 EUSAGE이면 현재 폴더에 package.json과 package-lock.json이 함께 있는지 확인합니다.

### V5.1 이하 사용자용 GAS V8.0 서버 업그레이드
- Apps Script 편집기에서 Router.gs 전체만 ZIP의 apps-script/Router.gs로 교체합니다. Code.gs, Database.gs, Catalog.gs, PublicAPI.gs 및 Script Properties는 기존 값을 유지합니다.
- 기존 Advanced Sheets API 서비스가 있는지 확인한 뒤 setupArchiveColumns를 실행합니다. 빈 또는 동일한 헤더만 준비하는 함수입니다. 기존 데이터 충돌 오류는 임의로 지우지 말고 확인합니다.
- testErpRouter 실행 로그를 확인합니다. 배포 > 배포 관리 > 기존 배포 편집 > 새 버전 > 배포. 기존 /exec URL을 유지합니다. GET 응답 version 8.0 확인.

새 설치는 .env.example을 .env.local로 복사한 뒤 자신의 GAS_API_URL과 ERP_API_TOKEN을 로컬에서만 입력합니다. API 키는 Google Apps Script Script Properties에 유지합니다. 브라우저에 비밀값을 전달하지 않습니다. 이 ZIP에는 실제 키나 실제 데이터가 없습니다.

## V7.1 사용자 편의 및 온보딩
- 보관함: 사이드바에 품목/BOM 통합 메뉴 및 보관 건수, 각 업무 페이지에서 바로가기 제공. 보관 후 해당 탭으로 자동 이동하며 복원은 확인을 거쳐 처리.
- 사용 안내: 가상 사업장 학습 모드 첫 화면, 11개 단계별 실습과 진행률. 성공한 가상 업무 기록으로 완료 상태를 판단하며 보고서 단계만 직접 확인 버튼으로 완료.
- 품목 등록, 거래처, 입고, 출고, 발주, 입고 처리, BOM 생산, 보관, 복원, 파일 가져오기, 보고서.
- 학습 기록·가상 재고는 기존 브라우저 로컬 저장소에만 저장, 실제 API 호출·시트 변경 없음. 실습 초기화는 확인 후 로컬 데이터만 초기화. BOM 교육 시작 시 해당 가상 업종만 제조로 변경될 수 있음.
- 세부 UI: 확인창, 버튼·메뉴 간격, 보관 목록 검색, 모바일 학습 화면. 원래 네이비·화이트 디자인 유지.
- 외부 공공 API의 실제 조회는 실제 업무에서만 가능. 서버 V6.0과 환경변수 그대로 유지.

## V7.0 추가 기능
- 재고 보고서: 품목별 재고 평가액, 재고 상태 및 미입고 발주량 조회, 검색·상태 필터.
- 부족 재고 보고서: 안전재고 부족량 및 추가 발주 권장량 계산. 자동 주문은 하지 않으며 보관 품목은 제외합니다.
- 입출고 기간 조회: 시작일/종료일, 입출고 구분 및 품목별 검색. 조회 결과 전체 CSV 저장(UTF-8 BOM, 수식 실행 방지).
- 긴 목록 페이지 분할, 모바일 메뉴 닫기, 수정/삭제 재확인 중 입력값 변경 시 확인 단계 초기화.
- V6.0 GAS 서버 및 기존 시트 스키마에 추가 변경 없음. 당시 보류한 Vercel 서버리스 프록시와 조달청은 V8.0에서 구현.

## 기능
- 품목·재고·입출고·발주·거래처·BOM 생산: V5.1 기능 및 이력 보존 정책 유지.
- 품목 관리 > 공공데이터 검색: PRODUCT_CATALOG의 상품명, 상품코드, 바코드 검색, 25행씩 조회, 선택 후 등록. 가격·재고 직접 입력.
- 엑셀 가져오기: PC 파일 직접 선택, XLSX 첫 시트 또는 UTF-8/CP949 CSV, 최대 200행. 헤더 자동 매핑/미리보기/중복 및 유효성 검사. 오류 한 건이라도 전체 미등록. 기존 데이터 덮어쓰지 않음.
- 거래처 관리 > 상태 조회: 저장된 사업자번호로 국세청 영업상태 조회 후 반영. 사업자번호 진위확인/대표자 확인은 아님.
- 환경 설정: 사업장명, 메뉴 업종, 소진공 공공 업종 참고 코드·명 저장, 새로고침 유지. 음식점/제조에 BOM 메뉴 표시.
- 수정·보관·삭제에 기존 UX 확인 단계 유지, 안내를 페이지 내 경고 형식으로 표시.
- 조달청: 물품목록정보서비스 15129417 품목 조회 적용. 승인 서비스 및 상세기능 일치 확인. 인증키 실제 호출은 사용자 확인 필요.

## 10개 시트
기존 스키마 유지. 새 시트 불필요. BUSINESS 첫 데이터 행을 현재 사업장으로 사용하며 SETTINGS에는 flow_erp_industry_mode 키만 추가/갱신합니다. ITEMS N열과 BOM D열의 archived_at 헤더를 확인하세요. PRODUCT_CATALOG 기존 데이터는 변경하지 않습니다.

## 공공데이터 출처
- 코레일유통: https://www.data.go.kr/data/15168114/fileData.do
- 국세청: https://www.data.go.kr/data/15081808/openapi.do
- 소진공: https://www.data.go.kr/data/15012005/openapi.do
- 조달청 물품목록정보서비스(승인 확인): https://www.data.go.kr/data/15129417/openapi.do

## 검증
`npm test` — Google Sheets 모의 환경 5개 회귀 테스트 그룹 및 보고서 3개 및 학습·보관 3개 테스트.
`npm run build` — React 빌드 검증.
실제 Google Sheets와 외부 공공 API는 사용자 계정과 승인 상태에 의존하므로 본 패키지에서는 실제 쓰기/호출을 하지 않았습니다.
실제 데이터 시연 전에 다음 체크리스트를 별도 테스트 품목으로 수행하세요.
- [ ] 연결됨, 대시보드 정상
- [ ] 공공상품 검색 → 25행 페이지 전환 → 등록 → ITEMS 출처 확인
- [ ] CSV/XLSX 테스트 파일로 품목 등록 → 중복 재등록 거부
- [ ] 거래처 상태 조회 → 시트 PARTNERS 상태 확인
- [ ] 사업장명/업종 저장 → 새로고침 → BOM 메뉴 표시 변화
- [ ] 입출고, 발주 전량 입고, BOM 생산 재고 검산
- [ ] 보관/복원, 중복 처리 거절, 재고 부족 차단
- [ ] 재고 보고서 3개 탭, 품목·날짜 검색, CSV 다운로드, 페이지 이동
- [ ] 모바일 메뉴 및 수정·삭제 재확인

## GitHub
.env.local, 실제 키, 거래 데이터, node_modules, dist는 업로드하지 않습니다. .gitignore 보강됨. ZIP의 .env.example은 자리표시자입니다. 실제 인증키가 포함된 기존 압축파일은 공개 저장소에 올리지 마세요.

### 브라우저 모의 테스트 재현 (선택)
Python playwright/openpyxl 및 Chromium 설치가 필요합니다. 로컬 Vite 서버를 켠 상태에서 `python tests/ui-mock-test.py` 실행. 브라우저 테스트는 모든 /api/erp 요청을 모의 응답 처리하므로 실제 DB를 수정하지 않습니다. FLOW_BROWSER_PATH 환경변수로 Chromium 실행 파일을 설정할 수 있습니다.
