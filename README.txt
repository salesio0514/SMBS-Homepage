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
현재 CSS는 해당 서체가 기기에 설치되어 있으면 우선 적용하도록 작성되어 있습니다.
웹사이트에서 모든 방문자에게 동일하게 보이게 하려면 정식 사용 허가를 확인한
KoPub 돋움체·바탕체 및 가톨릭체 웹폰트 파일을 assets/fonts 폴더에 넣고
CSS의 @font-face 경로를 연결해야 합니다. 가톨릭체 파일은 아직 제공되지 않았습니다.

연동 전 상태
- 선곡표: Google Sheets 연동 전 안내 문구
- 사연과 신청곡: Google Forms 링크 연결 전 안내 문구
- 공지사항: 게시판 연동 전 안내 문구
실제 운영 링크를 받으면 버튼과 데이터를 연결할 수 있습니다.

GitHub Pages 배포
저장소 루트에 이 폴더의 파일을 올린 뒤 Settings > Pages에서
Deploy from a branch / main / root를 선택하면 됩니다.
