# autokca SEO-C-1 · 카테고리 허브

2026-12-29 로컬 구현·검증 완료, 미배포. 이전 운영판 [[seo-b]].

## 탐색과 페이지 구성

홈의 분류 필터는 그대로 두고 각 섹션 제목 옆에 도구 비교 링크를 추가했다. 추천 3개, 입력·결과 형식 비교표, 추천 순서, 주의점, 다른 허브로 이어지는 링크를 제공한다. 모바일에서는 비교표를 도구별로 세로 배치한다. 작업 순서의 링크는 도구를 새로 여는 일반 링크다. 파일을 전달하려면 작업 완료 후 기존 연속 작업 기능을 사용한다.

| 기본 경로 | 비교 도구 | 활용 흐름 |
| --- | ---: | --- |
| /image-tools | 8 | 프로필 사진 크기 지정 후 용량 맞추기 |
| /pdf-tools | 6 | 서류 합치기, 페이지 정리, 부록 분리 |
| /gif-tools | 8 | 구간과 크기 조정 후 색상 수 줄이기 |
| /video-tools | 6 | 길이 편집, 9:16 화면 자르기, 압축 |

lib/image/hubs.ts의 primary는 홈 기본 분류와 도구의 상위 경로를 결정한다. JPG→PDF는 PDF, 동영상→GIF는 GIF, GIF→MP4는 동영상이 기본이다. extra는 보조 분류다. 기존 25개 도구의 주소와 ID는 유지한다. lib/image/messages/hubs.json에서 5개 언어를 관리한다.

## SEO와 분석

- 기본 영어와 /ko, /ja, /es, /pt에 허브 총 20개를 추가했다. 언어별 제목·설명, 공유 메타, canonical, hreflang, x-default, XML 사이트맵을 적용한다. 허브의 CollectionPage와 ItemList는 비교표의 순서와 같다. BreadcrumbList는 허브 2단계, 개별 도구 3단계로 화면과 일치한다.
- GA4 이벤트는 hub_open(홈 home, 도구 breadcrumb, 다른 허브 other_hub), hub_view(허브 표시 및 언어 전환), hub_tool_click(추천 recommendation, 표 comparison, 작업 순서 workflow)이다. hub_id, language, placement와 해당 시 tool_id를 보낸다. 파일명과 검색어는 포함하지 않는다.
- 배포 후 DebugView에서 수신 여부를 확인하고, 맞춤 측정기준 등록 여부도 점검한다. 허브 선택률은 허브를 본 세션 중 같은 허브에서 도구를 클릭한 세션 비율로 계산한다. 단순 이벤트 수 비율은 여러 번 클릭하면 100%를 넘을 수 있다.

## 검증

- npm run typecheck 및 npm run build 통과. 빌드 후 node scripts/check-category-hubs.mjs와 node scripts/check-tool-examples.mjs로 허브·목록·상위 경로와 기존 사례 125개를 확인한다. 이번 사이트맵은 도구 영역 170개와 기존 7개로 총 177개이며 언어 링크 1,020개를 확인했다.
- Edge 1440×900과 모바일 에뮬레이션 390×900에서 5개 언어 × 34개 경로 × 2 = 340건 통과. 홈 필터, 허브와 도구 간 이동, 언어 전환, 이미지 압축 결과 유지, 가로 넘침, 로컬 gtag 호출을 점검했다. 운영 GA4 수신 및 전체 변환 기능 재시험은 포함하지 않았다.
- 개발 서버 http://127.0.0.1:35214/ko/video-tools · 로컬 화면 비교 C:/Make_Web/seo-audit/ottoke-market/seo-c1/compare.html
