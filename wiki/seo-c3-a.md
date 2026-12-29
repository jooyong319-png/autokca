# SEO-C-3-A · 실전 가이드

2026-12-29 [운영 배포 완료](https://autokca.com/ko/guides) · [9174641](https://github.com/jooyong319-png/autokca/commit/9174641839998d9016d8a5e708132db13a3a8188) · Vercel dpl_4rabMArrYLX5ohnWc3eykerJQu1B READY. [[seo-c2]]의 비교선을 재사용한다. [가이드 허브](https://autokca.com/ko/guides)와 글 4개를 영어·한국어·일본어·스페인어·포르투갈어로 제공한다. 영어는 접두어가 없다. 홈 하단, 관련 도구, 가이드 하단에서 이동하며 링크는 파일을 넘기지 않는다.

## 측정

Windows Edge 159.0.4402.78 헤드리스 1440×900에서 개발 서버에 실제 파일을 입력했다. 15개 설정마다 3번씩 실행해 총 45회 측정했다. JPG는 프리셋 변경(자동 처리 대기 포함), 나머지는 변환 버튼 클릭부터 process_success까지 집계했다. 시간 중앙값에 해당하는 결과 파일을 사용했다. GIF·동영상은 첫 프레임을 비교하며 재생은 다운로드로 확인한다.

| 경로 | 설정 | 결과 바이트 |
|---|---|---|
| guides/image-size | ridge.jpg 1600×900, 50 / 100 / 200 KB | 49,498 / 98,041 / 196,923 |
| guides/video-size | loop.mp4 60초 무음, 자동 5 / 10 / 25 MB | 1,847,228 / 3,696,019 / 9,228,862 |
| guides/gif-quality | dusk.gif, 목표를 비우고 64색, 800 / 600 / 400 px | 1,771,779 / 1,079,830 / 558,163 |
| guides/gif-quality 추가 실험 | 800px, 128 / 64 / 32색 | 1,787,739 / 1,771,779 / 1,405,680 |
| guides/gif-vs-mp4 | dusk.gif, 480p 상한, 1 / 2 / 4회 | 427,087 / 853,457 / 1,706,197 |

동영상은 4초 영상을 15번 이어 만든 31,769,536바이트 예제다. 반복 장면이 많아 일반 촬영 영상보다 압축에 유리할 수 있다. GIF는 800px에서 색상 수만 줄여도 원본 1,287,810바이트보다 커졌다. 특정 파일의 결과를 일반화하지 않는다.

## 유지보수와 분석

- lib/image/guides.ts에 경로·관련 도구·수정일, messages/guides.json에 본문, benchmarks.json 및 gif-palette.json에 실측값이 있다. 엔진 변경 시 C:/Make_Web/seo-audit/ottoke-market/seo-c3/의 measure.cjs 및 width.cjs를 새 기록으로 실행한다. 기존 JSON을 재사용하므로 별도 디렉터리에서 측정하고 첫 프레임과 본문 숫자까지 갱신한다.
- 허브는 CollectionPage와 ItemList, 글은 WebPage의 mainEntity로 Article을 제공한다. 화면 경로와 BreadcrumbList를 일치시킨다. 운영 URL로 빌드 후 node scripts/check-guide-seo.cjs 및 node scripts/check-benchmarks.mjs --built를 실행한다.
- GA4 guide_open은 홈·도구·허브·관련 글의 가이드 링크, guide_view는 허브·글 조회, guide_setting_select는 설정 선택, guide_tool_click은 상단과 하단 도구 클릭이다. guide_id, language 및 해당 시 placement, tool_id, setting을 사용한다. 파일명은 보내지 않는다. 가이드별 도구 이동률은 해당 글 조회 세션 중 같은 글에서 도구를 클릭한 세션 비율로 계산한다.
- 로컬 Edge 데스크톱 1440×900, 터치 에뮬레이션 390×900에서 5개 언어별 홈·허브·글 4개·주요 도구 4개 총 100건 확인. 비교선·확대·설정·결과 다운로드·언어 전환·오버플로와 모의 GA4 호출을 검사했다. 운영 수신 및 검색 색인은 미확인이다. [전후 비교](../../seo-audit/ottoke-market/seo-c3/compare.html)

## 운영 검증 · 2026-12-29

- autokca.com에서 영어·한국어·일본어·스페인어·포르투갈어 각 홈, 허브, 가이드 4개, 주요 도구 4개를 Edge 데스크톱 1440×900 및 모바일 터치 에뮬레이션 390×900으로 검사했다. 100건 통과. 비교선, 확대, 설정 전환, 결과 다운로드와 용량, 언어 전환 시 설정 유지, 가로 넘침을 확인했다.
- 벤치마크 파일 45개가 로컬과 바이트 단위로 일치한다. 가이드 20개를 포함해 40개 페이지의 초기 HTML에서 예제 링크와 중앙값을 확인했다.
- 사이트맵 202개, 도구 영역 195개와 상호 언어 링크 1,170개, 활용 사례 125개, 기존 URL 220개 중 색인 허용 7개를 검증했다. 가이드 허브 5개와 글 20개의 구조화 데이터, canonical, robots.txt, ads.txt를 확인했다.
- guide_open, guide_view, guide_tool_click, guide_setting_select를 운영 dataLayer에서 확인했다. 외부 분석 전송은 차단했으며 GA4 수신 및 실제 Google 색인은 미확인이다. 화면과 검사 로그는 C:/Make_Web/seo-audit/ottoke-market/prod-c3/에 보관한다.
