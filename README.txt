SMBS 공식 홈페이지 초안
========================

1. index.html : 메인 홈페이지
2. program/index.html : 「출발, Classic과 함께」 프로그램 홈페이지
3. program/intro.html : 프로그램 소개
4. program/playlist.html : 선곡표
5. program/community.html : 사연과 신청곡
6. program/notices.html : 공지사항
7. about.html : SMBS 소개(현재 준비 중 화면)

디자인 기준
- 기본색: #4BB2FF
- 기본 서체: KoPubWorld 돋움체 / KoPubWorld 바탕체
- '살레시오중학교 방송부', 'SMBS', 'Salesio Middle School Broadcasting System' 등 브랜드 문구: 가톨릭체
- 로고와 비전 이미지는 제공된 원본을 그대로 사용

폰트 적용 안내
업로드해 주신 KoPub 2.0 TTF 파일 6종(돋움·바탕 Light/Medium/Bold)을 assets/fonts에 포함했고,
assets/style.css의 @font-face에 실제 파일 경로를 연결했습니다.
가톨릭체 파일은 아직 제공되지 않아 로컬 설치 글꼴을 우선 참조하도록 두었습니다.
가톨릭체 파일도 제공되면 같은 방식으로 웹폰트 연결이 가능합니다.

연동 전 상태
- 선곡표: Google Sheets 연동 전 안내 문구
- 사연과 신청곡: Google Forms 링크 연결 전 안내 문구
- 공지사항: 게시판 연동 전 안내 문구
실제 운영 링크를 받으면 버튼과 데이터를 연결할 수 있습니다.

GitHub Pages 배포
저장소 루트에 이 폴더의 파일을 올린 뒤 Settings > Pages에서
Deploy from a branch / main / root를 선택하면 됩니다.
