# SMBS 관리자 백엔드 (Cloudflare Worker)

## 1. Worker 생성
Cloudflare 대시보드 → Workers & Pages → Create → Create Worker에서 Worker를 만들고 `worker.js` 내용을 붙여넣어 배포합니다.

## 2. Worker 변수 및 Secret 등록
Worker → Settings → Variables and Secrets에 아래 값을 등록합니다.

| 이름 | 유형 | 값 |
|---|---|---|
| `GOOGLE_CLIENT_ID` | Variable | Google OAuth 클라이언트 ID |
| `GOOGLE_REDIRECT_URI` | Variable | 배포된 Worker 주소 + `/auth/callback` |
| `GOOGLE_CLIENT_SECRET` | Secret | Google OAuth 클라이언트 보안 비밀번호 |
| `GITHUB_TOKEN` | Secret | 이 저장소 Contents 읽기·쓰기 권한만 가진 Fine-grained PAT |
| `SESSION_SECRET` | Secret | 충분히 긴 무작위 문자열 |

Google OAuth 설정에서 승인된 리디렉션 URI에 `GOOGLE_REDIRECT_URI`와 동일한 주소를 등록합니다.
승인된 JavaScript 원본에는 `https://salesio0514.github.io`를 등록합니다.

## 3. Google OAuth
Google Cloud Console에서 OAuth 클라이언트를 만들고 애플리케이션 유형을 웹 애플리케이션으로 선택합니다. 테스트 사용자 또는 게시 상태 설정에 두 관리자 계정을 포함합니다.

허용 계정은 Worker 코드의 `ALLOWED_EMAILS` 두 주소로 제한되어 있습니다.

## 4. 주의
- GitHub 토큰, Google Client Secret, SESSION_SECRET은 반드시 Worker Secret으로 등록합니다.
- 이 값을 HTML/JavaScript 파일이나 GitHub 저장소에 넣지 않습니다.
- 로그인 세션은 8시간 후 만료됩니다.
- 이 Worker는 공지사항과 선곡표 JSON만 수정합니다.
