# Autoke 2-B · GIF 제작과 연속 편집

2026-12-28 [운영 배포 완료](https://autokca.com/ko) · [8c78601](https://github.com/jooyong319-png/autokca/commit/8c78601bf4c82964019e13e3c17592e7b1ebcfdc) · Vercel dpl_C4ndQuKKB1oAuKXNooRxQveWZ7nC READY. [개발 홈](http://127.0.0.1:35214/ko) · [[media-tools]] · [[image-tools]]

## 작업 흐름

홈은 추천 카드 3개(KB 압축, 동영상 GIF 변환, GIF 만들기), 이미지 8종, GIF 7종으로 구성한다. 동영상 필터에는 동영상 GIF 변환이 나온다. 추천 순서는 사용량 순위가 아니다.

| 경로 | 입력과 출력 | 세부 동작 |
|---|---|---|
| /gif-maker | JPG·PNG·WebP 2~80장 → GIF | 총 50 MB, 장당 2,400만 화소. 드래그 또는 화살표로 순서 변경. 첫 사진 비율로 맞추고 나머지는 자르지 않는다. 표시 시간 20~60,000ms, 10ms 단위. 기본 500ms. 한 번, 무한 또는 추가 반복 횟수. 용량 지정 시 최대 6회 색 수와 해상도를 조정한다. |
| /cut-gif | GIF → GIF | 시작·끝 모두 포함하는 1부터의 프레임 번호, 슬라이더와 썸네일. 앞의 부분 프레임도 합성한 다음 선택 구간을 저장한다. |
| /change-gif-speed | GIF → GIF | 0.25~4배, 프리셋 4종. 프레임별 지연을 10ms 단위로 반올림하며 최소 20ms다. 실제 재생 시간은 브라우저에 따라 달라진다. |
| /split-gif | GIF → PNG 또는 JPG · ZIP | 선택한 한 장을 저장하거나 전체를 ZIP으로 받는다. PNG는 투명도 유지, JPG는 흰색 배경. |

- GIF 입력 최대 25 MB, 500프레임. 기존 부분 프레임 합성 및 출력 팔레트 처리를 lib/media/frames.ts로 공유한다. 편집 작업은 edit.worker.ts에서 처리한다. OffscreenCanvas와 createImageBitmap을 지원하는 브라우저가 필요하다. GIF 재인코딩 시 색상 변화나 용량 증가가 가능하다. 출력 GIF 상한과 ZIP 내부 파일 합계 상한은 각각 64 MB다.
- GIF 결과가 25 MB 이하라면 압축, 크기 변경, 구간 자르기, 속도 변경, 추출 중 현재 도구를 제외한 작업으로 연결한다. 결과 Blob을 같은 탭에서 File로 넘기며 새로고침 후에는 복구할 수 없다. 다음 작업이 시작되면 이전 편집 상태를 보관하지 않는다. 주소, 제목, canonical, hreflang, 공유 메타도 함께 변경한다.
- 영어 루트와 ko, ja, es, pt 경로에 홈·도구 15개·안내 페이지를 각각 생성한다. 도구별 예시와 FAQ를 제공한다.

## GA4와 검증

- tool_view, file_selected, process_success, process_error, download_click에 tool_id와 language를 전달한다. file_selected에는 연속 작업의 자동 입력도 포함한다. download_click은 클릭 수이며 사용자 기기에 저장이 완료됐다는 의미는 아니다.
- 연속 작업 선택률은 같은 기간과 출발 도구에서 tool_chain 이벤트 수를 tool_chain_available 수로 나눈 값이다. 분모는 다음 도구를 제공한 결과 수로 실제 스크롤 노출 수와 다르다. tool_chain의 next_tool은 목적지 slug다. 파일명, 원본, 픽셀은 이벤트에 포함하지 않는다. 운영 GA4 수신과 맞춤 측정기준 등록은 별도 확인이 필요하다.
- 로컬 검사 자료는 C:/Make_Web/seo-audit/ottoke-market/phase2b/에 있다. Edge 데스크톱 1440×900과 모바일 에뮬레이션 390×900, 언어 5개에서 170회 페이지 검사. 85개 정적 경로와 대체 링크 510개 확인. flow.cjs에서 사진 3장 순서 변경 → 1.3초 GIF → 2프레임 자르기 → 2배속 → PNG와 JPG ZIP 저장까지 10회 실행하고 출력 파일 50개와 GA4 호출을 검사했다.
- edge.cjs에서 손상 파일 복구, 원본 교체, 취소 후 재시도, 불가능한 목표 용량, 설정 변경으로 이전 다운로드 해제, 투명 부분 프레임을 독립 디코더와 비교했다. gif-test.cjs에서 기존 2-A 도구 6건도 확인했다. 실제 모바일 기기와 Safari는 미검증이다.

## 2026-12-28 운영 검증

- autokca.com에서 영어·한국어·일본어·스페인어·포르투갈어 각각 17개 주소를 Edge 1440×900, 모바일 에뮬레이션 390×900으로 열었다. 총 170회 HTTP 200, 언어 선택, 대표 URL과 가로 넘침 검사 통과. 사이트맵과 HTML의 85개 대표 주소와 대체 링크 510개가 일치했다.
- 10개 조합에서 사진 순서 변경 → GIF 제작 → 구간 자르기 → 2배속 → 프레임 추출을 실행했다. GIF 30개, PNG 10개, JPG 묶음 ZIP 10개를 다운로드해 프레임 지연, 순서와 출력 형식을 검사했다. 모바일에서 WebM → GIF → 압축 → 크기 변경 → 자르기, 손상 파일 재시도·교체·취소 및 투명 프레임 합성 검사도 통과했다.
- GA4 dataLayer의 처리·다운로드·연속 작업 이벤트와 파일명 제외를 확인했다. 테스트 중 외부 요청을 차단해 실제 GA4 수신은 검증하지 않았다. 실제 휴대폰과 Safari는 미검증이다. 운영 캡처·스크립트·로그는 C:/Make_Web/seo-audit/ottoke-market/prod-8c78601/에 보관했다.
