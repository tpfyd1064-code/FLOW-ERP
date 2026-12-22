FLOW ERP V2 — Google Sheets 품목 조회·등록 연결
=============================================
전제: V1 React 프로젝트 실행 완료, Router.gs 배포 완료, .env.local 설정 완료.

1. VS Code Vite 실행 중이면 터미널에서 Ctrl+C로 종료.
2. 이 ZIP을 기존 D:\report\FLOW_ERP\flow-erp 폴더에 압축 해제.
   src/App.jsx 및 vite.config.js를 교체하고 src/api.js, server/erpProxy.js를 추가.
   기존 .env.local, .gitignore, package.json, node_modules, 기타 src 파일은 유지.
3. npm run dev (기존 Vite 프로젝트 폴더에서 실행).
4. http://localhost:5173/ 또는 터미널에 나온 로컬 주소 접속.
5. 상단 "Sheets 연결됨" 확인 -> 품목 관리 -> 품목 등록.
6. 테스트용 품목을 등록한 뒤 Google Sheets ITEMS 시트에 행이 추가되었는지 확인.
7. 브라우저 새로고침 후 동일 품목 표시 확인.

주의:
- 실제 ERP 데이터는 Google Sheets 모드, 가상 데이터는 별도 체험 모드.
- 이 버전은 ITEMS 조회 및 신규 등록만 실제 연결. 수정/삭제, 입출고/발주 등은 이후 연결.
- API 서버 오류 발생 시 새로고침으로 등록 여부 확인 후 재시도. 실패했다고 중복 등록하지 않도록 주의.
- .env.local은 절대로 공유하거나 Git에 올리지 않음. *.local이 .gitignore에 있어야 함.
- 로컬 개발 전용 중계 서버. 공개 배포는 별도의 인증 및 서버 구성 필요.
- Apps Script Router.gs 변경이 필요하지 않음(앞서 제공한 코드 기준).
- 서버 중계와 UI 소스의 문법 검증 및 모의 HTTP 테스트 완료. 실제 사용자 Google Sheets 연결은 미검증.
