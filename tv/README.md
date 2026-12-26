# Tiffin TV

`/tv` — 티핀의 린백(TV) 셸. `app-shell/web/tv.html` + `app-shell/web/src/tv/`에서 빌드되어 `app-shell/src/app.ts`의 Worker가 `/tv`(그리고 `/tv/pair`)로 서빙합니다.
앱의 번들·스타일과 분리된 자체 엔트리(`dist/tv.html`, 약 52KB JS + 18KB CSS)라 TV에서 가볍게 열립니다.

- `tizen/` — 삼성 TV / 삼탠바이미(Samsung Smart Monitor M5/M7/M8)용 **Hosted Web App** 껍데기(`config.xml`, `icon.png`, 오프라인 폴백 `index.html`)와 설치 안내. **삼탠바이미는 브라우저에서 `https://staging.tiffin.club/tv`를 여는 것만으로 설치 없이 바로** 볼 수 있습니다.
- 자세한 리모컨 매핑·🎤 말하기의 실제 경계·문제 해결은 [`tizen/README.md`](tizen/README.md)에 있습니다.
