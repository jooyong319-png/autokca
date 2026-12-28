# Autoke 이미지 도구 1단계

2026-12-28 · 운영 배포 완료 · 코드 350cc01. 이미지 도구 영문 브랜드는 **Autoke**로 확정했다. 도메인은 autokca.com 그대로 유지한다. 헤더·페이지 제목·Open Graph·소개에 Autoke를 쓰고, 다운로드는 원본명-autoke.확장자 또는 autoke.pdf, autoke.zip으로 저장한다. 기존 투표 서비스는 오또케 표기를 유지한다.

## 구조와 운영 경계

- 신규 홈 / 및 영어 도구는 app/(tools)에 둔다. 기존 투표 홈만 /polls로 이동했다. /q, /c, /blog, /admin, /api와 기존 약관은 유지했다. 기존 투표 브리프와 과거 배포 기록은 투표 영역 기준이다. DB와 운영 설정 변경 없음.
- Next 16, React 19, TypeScript. 도구 등록부 lib/image/catalog.ts, 공통 작업대 components/tools/Studio.tsx, lib/image/engine.ts와 process.worker.ts, batch.ts 사용. 새 도구는 광고 없이 구성했다. 소개·문의·개인정보·이용 안내는 /tool-info에 모았다.
- /compress-image-to-kb는 홈에도 표시한다. JPG·PNG를 JPEG로 내보내며 최대 1KB당 1000바이트로 검사한다. /resize-image는 픽셀·퍼센트, 중앙 크롭·여백을 지원한다. /compress-image는 JPEG·정적 WebP 화질 조절용이다.
- /webp-to-jpg, /webp-to-png, /png-to-jpg는 정지 이미지만 변환한다. /jpg-to-pdf는 순서·방향·여백 조절과 A4 또는 사진 크기 출력을 지원한다. /bulk-image-resizer는 긴 변 상한, ZIP, 실패분 재시도를 제공한다.
- 한 장 25MB, 24MP, 변당 10000px 이내. 묶음 24장·80MB, ZIP 구성 전 결과 100MB 이내. 원본 그대로 저장하거나 PDF에 삽입하면 메타데이터가 남을 수 있다.
- GA4는 기존 운영 분기를 이용한다. tool_view, file_selected, process_success, process_error, process_partial, download_click과 tool_id만 도구 이벤트로 보낸다. 다운로드 클릭은 실제 저장 완료와 다르다. 배포 전 GA4 자동 측정 및 데이터 수집 고지, 링크·도메인·기존 투표 유입 경로를 재검토한다.

## 확인 기록

- npm run build 및 npm run typecheck 통과. dev는 npm run dev -- --hostname 127.0.0.1 --port 35214.
- Playwright Edge 1440×900, 모바일 에뮬레이션 390×900에서 각각 8개 도구 다운로드 총 16건. JPEG/PNG 출력 포맷, 1600→800px, 100KB 제한, 2쪽 PDF, 같은 이름 2장 ZIP과 긴 변 1200px 검사. 1KB 실패 시 다운로드 차단, 손상 파일 혼합 시 부분 성공 확인. 기존 /polls 200 확인.
- 검증 스크립트와 캡처는 C:/Make_Web/seo-audit/ottoke-market/에 보관한다. 실기기 iOS·Android, Safari·Firefox, 실제 GA4 수신은 별도 검증 대상이다.
## 5개 언어와 검색 설정

- 2026-12-28 로컬 변경. 영어는 기존 경로 /, 한국어 /ko, 일본어 /ja, 스페인어 /es, 포르투갈어 /pt. 포르투갈어는 브라질 표기 기준이다. 홈과 도구 8개, 소개·정책 페이지를 합쳐 언어별 10개씩 정적 생성한다. 기존 투표 경로는 번역하지 않는다.
- app/(tools)/[[...path]]에서 허용 경로만 처리한다. lib/image/locales.ts가 경로와 대체 URL을 만들고 messages/*.json과 catalog.ts가 화면 문구를 제공한다. 도구 번역은 catalog.ts의 순서와 맞춘다. 작업 처리기는 오류 코드를 반환하며 화면에서 현재 언어로 표시한다.
- 언어 선택은 autoke.language에 저장한다. 첫 진입 시 저장한 언어 또는 브라우저 언어를 추천한다. URL 언어가 우선이며 강제 이동하지 않는다. 같은 도구의 언어 전환은 파일과 설정을 유지한다. 새로고침 시 파일은 사라진다.
- 빌드 시 NEXT_PUBLIC_SITE_URL=https://autokca.com 지정. 각 페이지의 제목·설명·HTML lang·Open Graph·Twitter·자기 참조 canonical을 확인한다. hreflang은 5개 언어와 영어 x-default를 연결한다. 로컬 환경의 localhost 설정을 배포에 사용하지 않는다.
- 빌드 및 타입 검사 통과. check-SEO.cjs에서 50개 URL과 대체 링크 300개를 검증했다. check-locales.cjs에서 Edge 1440×900과 모바일 에뮬레이션 390×900의 전체 경로, KB 도구의 언어 전환·파일·설정·오류 표시를 확인했다. 두 스크립트와 lang-*.png는 위 검증 자료 폴더에 있다. 운영 검증 기록은 아래를 참고한다.

## 2026-12-28 운영 배포

[운영 사이트](https://autokca.com/) · [코드 350cc01](https://github.com/jooyong319-png/autokca/commit/350cc014c4b6386554d1c1fd7d774e2fdb90c2f5) · Vercel production dpl_8JfoY7RrDDH6ueub9wRNGqo8Xmo1 READY. 기존 도메인 유지. 이전 운영 커밋 c765985.

- Edge 데스크톱 1440×900과 모바일 에뮬레이션 390×900에서 영어, 한국어, 일본어, 스페인어, 포르투갈어 각 10개 경로의 HTTP 200, 언어, 가로 넘침, 대표 주소를 검사했다. KB 도구의 언어 전환 시 결과와 설정이 유지되고 용량 초과 안내도 바뀌었다.
- 영문 도구 8개를 두 화면 크기에서 각각 실행하고 이미지 포맷과 픽셀, 100 KB 상한, 두 페이지 PDF, 중복 이름 ZIP의 다운로드 결과 16건을 확인했다. 실패 입력과 부분 성공도 검사했다.
- 운영 HTML과 sitemap.xml의 50개 대표 주소, og:url, 대체 언어 링크 300개 검증 통과. /polls, /q, /blog, /robots.txt, /ads.txt 응답 200. 검색엔진 색인 여부와 실제 GA4 수신은 확인하지 않았다. 테스트 트래픽 유입을 피하려고 검증 브라우저의 외부 요청을 차단했다.
- 운영 캡처와 스크립트는 C:/Make_Web/seo-audit/ottoke-market/prod-350cc01/에 보관했다. 실제 iOS와 Android 기기는 미검증이다.
