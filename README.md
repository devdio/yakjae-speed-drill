# 약재감별 반사 훈련 (speed-drill)

사진을 설정한 시간 동안 보여 주고, 이어서 정답(약재·기원식물)을 보여 준 뒤 다음 약재로 자동으로 넘어가는 정적 웹앱입니다. 빌드 과정이 없습니다.

## 파일
- `index.html`, `style.css`, `app.js` — 앱
- `data.json` — 약재 86종(한자·한글·기원식물·참고 문구)
- `img/` — 원본 PDF에서 오려낸 약재 사진(웹용 크기)
- `vercel.json` — 이미지 캐시, 검색엔진 노출 차단(noindex)

## 로컬에서 보기
```
cd speed-drill
python -m http.server 8000
```
브라우저에서 http://localhost:8000 을 엽니다. (`index.html`을 더블클릭하면 `data.json`을 못 읽으니 서버로 여세요.)

## 배포 (GitHub Pages)
- 저장소: https://github.com/devdio/yakjae-speed-drill
- 주소: https://devdio.github.io/yakjae-speed-drill/
- `main` 브랜치 루트가 그대로 배포됩니다. 파일을 고쳐 push하면 1~2분 뒤 반영됩니다.
- 검색엔진 노출은 `<meta name="robots" content="noindex">`로 막아 두었습니다(주소를 아는 사람은 접속 가능).

## 사용
- 설정: 사진 시간·정답 시간(1~120초, 1초 단위, 버튼을 누르고 있으면 연속 변경, 오른쪽 위 카운트다운), 범위(장), 무작위 순서, 다시 볼 약재만
- 키보드: Space 일시정지, → 정답/다음, ← 이전, X 다시 볼 목록, Esc 설정
- 설정과 "다시 볼 약재" 목록은 브라우저(localStorage)에 저장됩니다.
