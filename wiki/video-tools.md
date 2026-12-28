# Autoke 2-C-1 · 동영상 처리

2026-12-28 [운영 배포 완료](https://autokca.com/ko) · [92d0197](https://github.com/jooyong319-png/autokca/commit/92d0197f302f8b8d034d659a1f736c43671e9c81) · Vercel dpl_5rht7PAw7AmWJsJPaPTKwpV1nkWU READY. [개발 홈](http://127.0.0.1:35214/ko) · [[gif-editing]] · [[media-tools]]

## 기능과 제한

- [GIF → MP4](http://127.0.0.1:35214/ko/gif-to-mp4)는 투명 GIF의 부분 프레임을 합성하고 배경색을 적용한 뒤 시간 정보를 반영해 무음 H.264 MP4로 만든다. 재생 횟수는 1~20회, 기본 1회다. 0 지연은 기존 처리 규칙대로 100ms로 해석한다. 원본을 확대하지 않고 짝수 픽셀로 반올림한다. GIF 입력은 25 MB, 500프레임, 누적 3억 픽셀 이내다.
- [동영상 소리 제거](http://127.0.0.1:35214/ko/mute-video)는 MP4·MOV·WebM에서 주 영상만 MP4로 저장하고 오디오 트랙을 제거한다. 호환되는 H.264는 영상 패킷을 복사하며 다른 지원 코덱은 H.264로 변환한다. 오디오 트랙이 없으면 재변환 없이 안내한다. 원본과 결과를 전환해 재생할 수 있다.
- 화면 폭 700px 이하에서는 동영상 50 MB, 60초, GIF 변환 최대 720p다. 큰 화면은 200 MB, 300초, 1080p다. 소리 제거 시 H.264 복사는 원본 해상도를 유지하며 최대 화소 수는 3840×2160이다. 재인코딩은 화면별 해상도 한도 이내에서만 지원한다. 브라우저 코덱과 누적 화소 제한에 따라 작은 파일도 처리하지 못할 수 있다.
- lib/media/video.worker.ts에서 Mediabunny와 WebCodecs로 처리한다. 작업 취소는 Worker를 종료하고 결과 저장 전에 MP4의 코덱 및 오디오 트랙 수를 재검사한다. 파일은 서버로 보내지 않는다. 결과 MP4는 동영상 GIF 변환으로, 기존 GIF 결과는 GIF → MP4로 연결한다. 새로고침하면 작업은 사라진다.
- 홈에는 이미지 8종, GIF 7종, 영상 2종을 배치했다. GIF와 동영상 사이의 두 변환 도구는 양쪽 필터에서 검색된다. 영어 루트와 ko, ja, es, pt를 포함해 홈·17개 도구·안내 페이지 95개를 정적으로 생성한다.

## GA4

- tool_view의 webcodecs_available은 VideoEncoder 존재 여부다. 파일 단위 호환 여부와 구분한다. file_selected의 input_method는 manual 또는 chain, video_input_checked는 video_codec과 audio_present를 포함한다.
- process_start, process_success, process_error, process_cancel, download_click과 tool_chain_available, tool_chain을 사용한다. processing_ms는 처리 시간이다. 실패율은 같은 도구의 stage=export인 process_error 수를 process_start 수로 나눈다. stage=inspect는 입력 확인 오류로 구분한다. 파일명과 내용은 제외한다.
- 로컬에서 gtag 대체 함수로 호출을 검증했다. 운영 GA4 수신과 사용자 정의 측정기준 등록은 확인하지 않았다.

## 로컬 검증 기록

- 자료 폴더 C:/Make_Web/seo-audit/ottoke-market/phase2c1/에 스크립트, 로그, 화면과 출력 파일이 있다. FFmpeg와 ffprobe는 검증 전용이다.
- Edge 1440×900과 모바일 에뮬레이션 390×900에서 5개 언어 총 190회 경로 검사, 빌드 결과 canonical과 og:url 및 대체 링크 570개 검사 통과.
- 신규 MP4 다운로드 20건을 검사했다. 12프레임 1.2초 GIF를 두 번 재생하면 24프레임 2.4초가 되고 지정한 파란 배경으로 출력됐다. 오디오가 포함된 MP4, MOV, WebM 샘플의 결과는 영상 한 트랙, 오디오 0개였다. MP4와 MOV의 H.264 패킷 해시는 원본과 일치했다.
- 무음 파일, 손상 파일, 취소 후 재시도, 설정 변경 후 다운로드 해제, GIF 크기 변경 → MP4 → GIF 왕복 확인. 실제 휴대폰과 Safari, 최대 용량 장시간 부하 검사는 미실시.

## 2026-12-28 운영 검증

- [GIF → MP4](https://autokca.com/ko/gif-to-mp4)와 [동영상 소리 제거](https://autokca.com/ko/mute-video)를 영어·한국어·일본어·스페인어·포르투갈어로 실행했다. Edge 데스크톱 1440×900 및 모바일 에뮬레이션 390×900에서 언어당 19개 주소를 열어 190회 HTTP 200, 언어·대표 URL·가로 넘침을 검사했다. 사이트맵과 HTML의 95개 대표 주소, 대체 링크 570개가 일치했다.
- 다운로드한 MP4 20건 모두 H.264 영상 단일 트랙, 오디오 0개였다. 투명 GIF 결과 10건은 파란 배경과 2회 재생 설정에서 24프레임, 2.4초였다. 음소거 결과 10건은 480×270, 2초였다. MP4와 MOV의 H.264 패킷 해시가 원본과 일치했고 WebM도 MP4로 변환됐다.
- 손상·무음 입력, 파일 교체, 원본 비교, 언어 전환, 21회 재생 차단, 취소와 재시도, GIF → MP4 → GIF 왕복을 확인했다. 도구 전환 후 입력 검사는 새 작업대가 준비된 뒤 진행한다.
- GA4 dataLayer에서 도구·언어·처리·다운로드 및 연속 편집 이벤트를 확인했다. 외부 분석 요청을 차단해 실제 수신은 미검증이다. 실제 휴대폰과 Safari, 대용량 부하 시험은 별도다. 캡처, 출력, 검증 스크립트는 C:/Make_Web/seo-audit/ottoke-market/prod-92d0197/에 있다.
