# SEO-C-2 · 실제 변환 예제와 전후 비교

2026-12-29 [운영 배포 완료](https://autokca.com/ko/compress-image#benchmark) · [00f651e](https://github.com/jooyong319-png/autokca/commit/00f651eb6b90fbf3cbd4549caf05f2b1cd7c8c2f) · Vercel dpl_2M7FGZXULxyZMXdRwA2rk6j8UVPr READY. [[seo-c1]]의 각 허브에서 해당 언어 도구의 #benchmark로 연결한다. hub_tool_click의 placement 값은 benchmark다.

| 도구 | 원본 바이트 | 설정 순서 | 결과 바이트 | 중앙값 ms |
|---|---:|---|---|---|
| compress-image | 321174 | 90 / 75 / 45% | 126279 / 77487 / 49498 | 287 / 290 / 294 |
| gif-to-mp4 | 1287810 | 360 / 480p 상한 | 221859 / 427087 | 654 / 534 |
| compress-video | 506919 | 0.12 / 0.22 / 0.35 MB | 51005 / 90839 / 144766 | 455 / 481 / 912 |
| pdf-to-png | 6092 | 72 / 150 / 300 DPI | 35262 / 96149 / 245939 | 77 / 81 / 88 |

## 측정과 해석

Windows Edge 159.0.4402.78 헤드리스 1440×900, 로컬 dev에서 자체 제작한 예제를 설정별 3회씩 실제 도구로 변환했다. 설정 적용 또는 변환 클릭부터 process_success까지 측정하고 다운로드는 제외했다. JPG는 자동 처리 대기 240ms를 포함한다. 세 기록 중 중앙값에 해당하는 파일을 제공한다. 단일 환경의 예제이므로 기기별 성능이나 일반 파일 압축률을 보장하지 않는다.

비교선과 4배 확대는 예제 전용이다. 영상은 첫 프레임을 표시하고 움직임은 다운로드로 확인한다. PDF는 72 DPI PNG와 선택한 PNG를 비교하며 72 선택 시 150을 기준으로 한다. 용량 변화율도 같은 두 PNG 기준이다. 원본 다운로드는 PDF다.

## 유지보수와 검증

- lib/image/benchmarks.json에 측정 기록, public/benchmarks에 원본·결과·첫 프레임, lib/image/messages/benchmarks.json에 다국어 설명을 보관한다.
- 엔진이나 기본 설정 변경 시 원본 파일을 같은 설정으로 재실행한다. [로컬 측정 스크립트](../../seo-audit/ottoke-market/seo-c2/measure.cjs)는 runs.json을 재사용하고 결과 파일을 쓰므로 별도 작업 사본과 빈 기록에서 시작한다. 날짜·브라우저·실측값·첫 프레임과 5개 언어 설명을 함께 갱신한다.
- npm run build 후 node scripts/check-benchmarks.mjs --built 로 파일 크기·해상도·영상 길이·중앙값 및 20개 정적 페이지의 수치 노출을 확인한다. 이번 빌드에서 170개 정적 페이지와 hreflang 1,020개도 통과했다.
- en/ko/ja/es/pt × 4허브와 4도구 × Edge 1440×900 및 390×900 터치 에뮬레이션. 허브 링크와 GA4 호출 모의 검사, 비교선 키보드 조작, 확대, 설정 전환, 결과 파일 다운로드, 측정 방법과 가로 넘침 확인. [전후 화면](../../seo-audit/ottoke-market/seo-c2/compare.html)

## 2026-12-29 운영 검증

- autokca.com에서 en·ko·ja·es·pt 각각 허브 4곳과 도구 4곳을 Edge 데스크톱 1440×900과 모바일 터치 에뮬레이션 390×900으로 확인했다. 총 80건 통과. 비교선 키보드 조작, 4배 확대, 설정별 이미지와 선택 결과 링크, 마지막 설정 파일 다운로드, 측정 방법 표시와 가로 넘침을 검사했다.
- 운영 예제 파일 22개가 로컬과 바이트 단위로 일치했다. 언어별 벤치마크 페이지 20개에서 서버가 보낸 HTML에 원본 링크와 측정 중앙값이 포함됐다.
- 사이트맵 177개, 도구 영역 170개와 상호 언어 링크 1,020개, 활용 사례 125개, 기존 URL 220개 중 색인 허용 7개, robots.txt 및 ads.txt를 확인했다.
- 허브 클릭의 benchmark 값은 페이지 dataLayer에서 확인했다. 외부 분석 요청은 차단해 GA4 수신은 검증하지 않았다. 검사 로그와 화면은 C:/Make_Web/seo-audit/ottoke-market/prod-c2/에 있다.
