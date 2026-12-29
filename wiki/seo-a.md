# autokca SEO-A

2026-12-29 · [운영 배포 완료](https://autokca.com/ko) · [8a72880](https://github.com/jooyong319-png/autokca/commit/8a728805077df3348159f54d140d64218fdc5105) · Vercel dpl_78Eeo2kc8yjfZeLk3Wy7g5d1PicZ READY. 이전 기록 [[workspace-ux]]. 이전 오또케 문서와 기준이 다르면 여기의 색인 정책을 적용한다.

## 색인과 사이트맵

- 파일 도구 5개 언어(en 기본, ko, ja, es, pt) × (홈 1 + 도구 24 + 안내 4) = 145개. 각 페이지의 canonical은 해당 언어의 자기 주소다. HTML과 XML에 언어 5개와 영어 x-default를 함께 둔다.
- 오또케는 기본 noindex, follow. 관리자 등 별도 제한은 유지한다. 공개 주소는 robots.txt로 차단하지 않는다. 기존 링크, 투표 기록, 블로그를 보존한다.
- /blog와 게시글은 계속 색인 허용. /q/[slug]는 실제 집계 연결, 5표 이상, 댓글 2개 이상을 모두 만족해야 허용한다. 배경 글과 AI 답변만으로 열지 않는다. lib/tiers.ts의 indexable을 메타데이터, 사이트맵, 통계 API에서 공유한다.
- 이번 빌드에서 145 + 블로그 2 + 질문 5 = 152개. 집계 및 재생성 시점에 따라 달라진다. 사이트맵 수는 실제 Google 색인 수와 다르다.

## 안내 페이지와 검색 표현

- /tool-info(처리 방식·활용 예시·기기 제한), /tool-privacy, /tool-terms, /tool-contact. 기존 소개 해시 링크는 해당 언어의 개별 문서로 연결한다. /privacy, /terms는 계속 오또케 전용이다.
- lib/image/messages/info.json에서 5개 언어를 함께 관리한다. 문의처는 SITE.email. 파일 로컬 처리, 최근 도구 ID 최대 4개, Vercel, GA4, 문의 정보, 향후 광고 쿠키를 구분한다.
- ToolSchema에서 WebSite, Organization, WebPage 또는 AboutPage·ContactPage, 하위 페이지 BreadcrumbList, 도구 WebApplication을 JSON-LD로 출력한다. 언어 변경이나 연속 작업 시 현재 경로를 따라간다.
- AdSense 계정 메타 태그와 public/ads.txt의 pub-2847198878846961을 일치시켰다. 오또케 광고 스크립트와 피드 슬롯을 비활성화했다. GA4는 기존 운영 환경 조건을 유지한다. 게재 재개 전 실제 광고 위치, 동의 절차와 방침, 운영자 정보와 보관 기준을 검토한다.

## 검증 및 배포 후 점검

- npm run typecheck, 운영 도메인 기준 npm run build 성공. 생성 HTML의 대표 URL·언어 링크 870개·구조화 데이터·광고 확인 태그, 기존 페이지 220개의 robots와 사이트맵 대조 통과.
- 로컬 검증 자료는 C:/Make_Web/seo-audit/ottoke-market/seo-a/에 있다. Search Console에서 새 안내와 기존 제외 질문을 각각 검사한다. 계정 승인이나 검색 노출은 별도 확인한다.

- Edge 개발 서버에서 1440×900 및 390×900 모바일 에뮬레이션으로 각각 145개 URL의 응답·화면 폭·언어·구조화 데이터를 확인했다. 예전 #privacy 이동, 이미지 압축 결과 유지와 오류 문구 언어 전환도 통과했다. 전체 변환 엔진의 기능 재시험은 범위에 포함하지 않았다.

## 운영 검증

- autokca.com의 운영 커밋을 확인했다. 사이트맵 152개, robots.txt와 ads.txt 정상. 기존 220개 주소의 HTML robots 지시를 대조해 7개 허용, 213개 제외를 확인했다.
- 파일 도구 영역 145개 주소의 canonical, OG URL, 상호 hreflang 870개, JSON-LD, GA4 스크립트와 광고 계정 메타 태그를 확인했다. 검사한 도구 및 기존 페이지에 광고 스크립트가 없다. 실제 광고 심사 결과와 검색엔진의 재색인 상태는 별도다.
- Edge 1440×900과 모바일 에뮬레이션 390×900에서 en, ko, ja, es, pt 각각 29개 경로씩 총 290건 통과. 소개 해시 이동, 이미지 압축 결과와 설정 유지, 언어별 오류 문구도 통과했다. 외부 분석 전송은 브라우저 테스트에서 차단했다. 자료는 C:/Make_Web/seo-audit/ottoke-market/prod-8a72880/에 있다.
