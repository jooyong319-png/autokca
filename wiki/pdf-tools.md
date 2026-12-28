# Autoke 3-A · PDF 편집과 이미지 변환

2026-12-29 · [운영 홈](https://autokca.com/ko) · [e358a02](https://github.com/jooyong319-png/autokca/commit/e358a0232a6bded589eba8feb6fc9a50499b8424) 운영 배포 완료. Vercel dpl_EVvVouMHN5jjnz564Exo1CXYq5ie READY. 직전 운영판은 [[video-editing]] 참고.

## 작업 흐름

- [PDF 합치기](https://autokca.com/ko/merge-pdf)에서 문서 2개 이상을 추가하고 첫 페이지, 쪽수, 크기를 확인한다. 문서 단위로 끌거나 화살표로 옮긴다.
- [PDF 나누기](https://autokca.com/ko/split-pdf)는 1부터 세며 1-3,5는 두 파일이 된다. 중복과 범위 이탈을 막고 한 장씩 또는 N장씩 나눌 수 있다. 결과 파일 수를 표시하고 남은 쪽도 보존한다.
- [PDF 페이지 편집](https://autokca.com/ko/organize-pdf)은 원본 쪽 번호로 표시한다. 다중 선택, 순서 변경, 90도 회전, 전체 회전, 복제, 삭제, 최대 30단계 실행 취소가 가능하다.
- [JPG](https://autokca.com/ko/pdf-to-jpg)와 [PNG](https://autokca.com/ko/pdf-to-png)는 페이지 전체를 흰 배경에 그린다. 72·96·150·200·300 DPI 기준으로 픽셀 수를 정한다. JPG 품질은 30~100이다. 여러 결과는 ZIP 또는 개별 파일로 받는다.
- JPG → PDF에서 새 PDF 도구로 연결한다. PDF 출력은 다른 PDF 도구로, 이미지 출력은 KB 압축·크기 변경과 JPG → PDF 또는 PNG → JPG로 연결한다. 여러 결과 중 선택한 한 파일만 전달한다. 페이지를 새로 열면 작업이 사라진다.
- 홈에는 추천 3개와 중복 없는 24개가 있다. JPG → PDF는 전체 목록에서 PDF에 배치하며 이미지 필터에도 보인다. PDF 필터 6개, 이미지 필터 8개다.

## 운영과 한계

- npm run dev 및 npm run build 직전 scripts/pdf-assets.mjs가 pdfjs-dist의 워커와 글꼴·CMap·WASM 등을 public/pdfjs에 복사한다. 자동 생성 폴더는 Git에서 제외한다. 작업 시 PDF.js로 읽고 pdf-lib로 페이지를 복사하며 Canvas와 fflate로 이미지와 ZIP을 만든다. 파일을 서버로 전송하지 않는다.
- 폭 700px 이하는 파일당 20 MB, 합치기 15개·총 60 MB, 100쪽, 이미지당 8 MP다. 큰 화면은 50 MB, 30개·150 MB, 300쪽, 20 MP다. 출력 합계도 각각 60·150 MB 이내다. 브라우저 메모리에 따라 한도 이내에서도 실패할 수 있다. 암호화된 PDF는 거부한다. 양식, 책갈피, 전자서명 보존은 보장하지 않는다.
- en 루트, ko·ja·es·pt 접두사. 도구별 제목, 설명, 사용 예, FAQ, 관련 링크와 표준 URL, 언어 대체 링크를 둔다. 사이트맵에서 홈·24개 도구·안내 각 5개 언어 총 130개와 대체 링크 780개를 검사했다.
- GA4 PDF 이벤트는 tool_view, file_selected, process_start, process_success, process_error, download_click, tool_chain_available, tool_chain이다. tool_id, language와 이동 시 next_tool만 추가한다. 연속 작업 전환은 동일 기간과 도구에서 tool_chain_available 이후 tool_chain을 보낸 사용자 비율로 본다. 로컬 gtag 호출과 운영 브라우저 dataLayer의 이벤트 8종을 확인했다. 테스트 유입을 막으려고 외부 요청을 차단해 GA4 보고서 수신은 검증하지 않았다.

## 검증

Edge 1440×900과 모바일 에뮬레이션 390×900에서 5개 언어 260회 페이지 검사. 합친 문서 순서, 분할 3종과 ZIP, 복제·회전·삭제·실행 취소, 이미지 포맷·치수와 연속 작업을 검사했다. 암호화·손상 입력, 중복 범위 거부와 결과를 유지한 언어 변경도 확인했다. 실제 기기 및 최대 한도 부하 검사는 미실시.

자료는 C:/Make_Web/seo-audit/ottoke-market/phase3a/에 있다. home.cjs, check-locales.cjs, check-SEO.cjs, pdf.cjs, more.cjs와 before·after, merge, organize, jpg, png 화면을 참고한다.

## 운영 검증 기록

- autokca.com에서 위 화면 검사 260회와 PDF 5종 출력 및 연속 작업 검사를 통과했다. 5개 언어 간 결과 유지와 가로 넘침 여부를 확인했다. 암호화 입력 거부 검사는 테스트 파일 경로를 수정한 뒤 두 화면에서 다시 통과했다.
- 사이트맵의 130개 URL에서 canonical, og:url, 상호 hreflang 780개 일치. PDF 워커와 /polls, /q, /blog, /robots.txt, /ads.txt 응답 확인.
- 운영 캡처, 생성 파일 및 검증 로그는 C:/Make_Web/seo-audit/ottoke-market/prod-e358a02/에 보관한다.
