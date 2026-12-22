# FLOW ERP V8.0 최종 배포 — 조달청 + Vercel
2026-12-22

## 목표
- React/Vite 정적 프런트엔드 + Vercel Node.js Functions /api/erp·/api/session + Google Apps Script V8.0 + Google Sheets.
- 공개 주소 기본 화면: 가상 데이터 기반 사용 안내(브라우저 저장). 실제 업무 모드: 관리자 로그인 및 서버에서 인증된 세션 필요. 공개 방문자가 실제 DB를 읽거나 수정할 수 없도록 API 자체에서 검사.
- Apps Script API 토큰은 Vercel/로컬 서버에서만 사용. 공공데이터 인증키는 GAS Script Properties에서만 사용.
- 소상공인 프로젝트 시연용 단일 관리자/단일 사업장 구조. 계정별 권한, 계정 복구, 서버 측 세션 철회·분산 속도 제한은 미구현이므로 상용 멀티테넌트 ERP 아님.

## 1. PC 업데이트
기존 코드와 시트 백업 후 ZIP의 flow-erp 내부 파일을 기존 D:\report\FLOW_ERP\flow-erp에 덮어쓰기.
기존 .env.local 보존. 실제 키가 없는 .env.example만 포함.
```powershell
cd D:\report\FLOW_ERP\flow-erp
npm test
npm run dev
```
로컬 Vite 개발 서버는 기존처럼 localhost로만 연결되며 관리자 로그인 불필요. 실제 배포에서는 서버의 인증을 필수 적용.
npm ci는 의존성 설치가 필요한 경우만 실행. 새 패키지 없음.

## 2. 조달청 API 확인 및 GAS 서버 업데이트
사용할 서비스: 조달청_물품목록정보서비스, 공공데이터포털 ID 15129417
https://www.data.go.kr/data/15129417/openapi.do
상세기능: 목록정보(일반검색) 품목 목록 조회
영문 오퍼레이션: getThngPrdnmLocplcAccotListInfoInfoPrdlstSearch02
사용자 제공 활용신청 화면에서 처리상태 승인, 활용기간 2026-12-17~2028-12-17, 상세기능 3번 일일 트래픽 1000, End Point 및 오퍼레이션 일치 확인. 추가 발급 신청 불필요. 실제 인증키 호출은 미확인.

1. Apps Script 프로젝트 설정(톱니바퀴) > 스크립트 속성. PPS_API_KEY는 승인받은 키(일반 인증키 Decoding 또는 Encoding 모두 지원)를 유지/등록.
2. PPS_LIST_OPERATION 속성이 이미 있다면 아래 값으로 수정. 없으면 V8 기본값을 사용하므로 필수 아님.
   getThngPrdnmLocplcAccotListInfoInfoPrdlstSearch02
3. 기존 Router.gs만 ZIP의 apps-script/Router.gs 전체로 교체, 저장. Code.gs/Database.gs/Catalog.gs/PublicAPI.gs 및 기타 스크립트 속성은 유지. V6.0에서 스키마 및 보관 열을 적용한 상태라면 스키마 변경 없음.
4. 함수 목록 testPpsCatalog 선택 → 실행 → "조달청 접속 성공 · 결과 ...건". 0건이면 정상 응답이지만 다른 실제 키워드로 UI에서 검색해 결과 확인. HTTP 오류/인증 오류시 승인 서비스 및 키 확인. 테스트는 데이터베이스 쓰기 없음.
5. 배포 > 배포 관리 > 기존 배포 편집 > 버전 새 버전 > 배포. 기존 /exec 주소 유지. 웹 앱 GET 응답 version 8.0 확인.
6. 로컬 실제 모드 > 품목 관리 > 공공데이터 검색 > 조달청 물품 목록 > 사무용의자/프린터 또는 8자리 물품식별번호, 10자리 세부품명번호 검색. 선택 등록 후 품목코드는 PPS-식별번호, 출처 PPS. 재고·단가·단위는 직접 확인하여 입력. 공공 데이터가 실제 사업장 재고는 아님.

## 3. GitHub Desktop
1. flow-erp 저장소 선택, Changes 확인.
2. .env.local, 실제 키/거래 데이터/node_modules/dist/.vercel 등이 목록에 없는지 확인. .env.example은 자리표시자만 포함.
3. Summary: V8.0 - PPS catalog and Vercel deployment
4. Commit to main → Push origin. GitHub 저장소에 api/erp.js, api/session.js, vercel.json, server/session.js가 있는지 확인.
5. GitHub와 Vercel 기존 연동 유지, Root Directory는 FLOW-ERP(root), Vite, Build Command npm run build, Output Directory dist.

## 4. Vercel 설정
기존 프로젝트 환경변수 페이지(현재 계정 경로):
https://vercel.com/tpfyd1064-1502/flow-erp/settings/environment-variables
프로젝트 사이드바 Environment Variables → Add Environment Variable.
아래 3개 변수 모두 Production 선택. Preview에는 실제 DB 비밀값을 등록하지 않는 것을 권장.
- GAS_API_URL: 기존 .env.local의 GAS_API_URL 값 (https://script.google.com/macros/s/.../exec)
- ERP_API_TOKEN: 기존 .env.local의 ERP_API_TOKEN 값 (Apps Script Script Properties와 동일)
- ERP_ACCESS_PASSWORD: 별도 관리자 로그인 비밀번호. **새 랜덤값 생성**, ERP_API_TOKEN 또는 다른 공공데이터 키 사용 금지.

VS Code PowerShell에서 관리자 비밀번호 생성(출력값을 Vercel에만 복사, 안전하게 별도 기록):
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

각 변수 Add/Save. Sensitive 옵션이 표시되면 사용. VITE_ 접두사 붙이지 말 것.
PPS_API_KEY, NTS_API_KEY, SBIZ_API_KEY는 Vercel에 넣지 않음.
Deployments > 최신 main 배포 > ... > Redeploy (환경변수 변경은 새 배포부터 적용).
상태 Ready 후 프로젝트 Production domain 접속 (기존: https://flow-erp-umber.vercel.app).
Vercel Deployment Protection의 Standard Protection은 일반 Production 도메인 공개 및 Preview 보호가 가능한 구성인지 확인. 공개하기 전에 관리자 인증이 실제로 작동하는지 검사. 별도의 보호 정책을 무리하게 끄지 말 것.

## 5. 배포 후 확인
- [ ] 시크릿 창에서 Production 도메인 접속 → 사용 안내 및 가상 실습이 표시된다.
- [ ] 로그인 없이 실제 모드 접근 → 비밀번호 입력 화면.
- [ ] 잘못된 비밀번호 거부.
- [ ] 새 관리자 비밀번호 로그인 → Sheets 연결됨.
- [ ] 조달청 검색 및 품목 선택 등록 → Google Sheets에 출처 PPS 확인.
- [ ] 로그아웃 후 실제 업무 모드로 다시 들어가면 비밀번호 요청.
- [ ] 시크릿 창에서 /api/erp POST 직접 호출 시 401로 차단.
- [ ] 기존 가상 데이터 실습에는 실제 DB 변경 없음.
- 중요: 실패한 저장 요청을 자동 반복하지 말고 먼저 목록 재조회.

## 검증
모의 GAS 회귀 테스트 5개 그룹, JS 9개 단위 테스트(공개 호스팅 인증/세션, 보고서, 학습 보관) 성공, Vite 생산 빌드 성공.
실제 Vercel 계정 및 승인된 조달청 키는 사용자가 보유하고 있어 실서비스 배포 및 외부 API 호출은 직접 확인하지 못함. 사용자 제공 화면에서 승인 서비스명 및 상세기능 일치 확인 완료.
