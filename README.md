# NE · 도감

세로 한 면 화면에서는 책갈피 8개가 하단 한 줄에 고정되며 한 번 눌러 바로 이동합니다. 이름은 세로쓰기로 표시하고, 가로 화면에서는 기존 종이에 붙은 책갈피로 돌아갑니다.

밝은 핑크색 달빛 나비를 표지에 새기고 첫 장에 초승달과 날개 달린 열쇠를 담은 마도서. HTML 콘텐츠를 한 권의 연속된 책에 배치하는 GitHub Pages 정적 사이트입니다. 프런트엔드 런타임 라이브러리나 별도 서버가 필요하지 않습니다.

## 사용법

- 처음 열면 책이 내려앉고 표지가 열린 뒤 현재 화면의 열람 위치로 이동합니다. `건너뛰기`와 OS의 동작 줄이기 설정을 지원합니다.
- 배경음악은 화면을 처음 누르거나 키보드로 조작하면 시작됩니다. 자동재생이 허용되면 첫 표지가 열리기 전에도 잠금쇠가 풀리는 소리가 납니다. 자동재생이 차단된 경우 표지가 열리기 전에 화면을 누르면 들을 수 있습니다. 상단 음표를 눌러 배경음악과 효과음의 음량을 따로 바꾸거나 전체 음소거할 수 있습니다. 소리 설정은 이 브라우저의 `ne.book.sound.v1`에 저장하며 탭이 숨겨지면 재생을 멈춥니다.
- 넓은 화면은 양면, 좁은 화면과 세로 태블릿은 한 면을 표시합니다. 판단 기준은 CSS 뷰포트의 너비와 비율입니다. 640px처럼 좁은 PC 창도 가독성을 위해 한 면으로 표시합니다.
- 한 면 보기에서 왼쪽 → 오른쪽은 카메라 이동, 오른쪽 → 다음 왼쪽은 종이 넘김과 카메라 이동입니다. 반대 방향도 가능합니다.
- 터치는 페이지 빈 부분을 좌우로 쓸어 넘깁니다. 마우스는 종이의 바깥 가장자리를 드래그합니다. 거리가 부족하면 돌아오고, 충분히 이동하거나 빠르게 놓으면 완료됩니다.
- 양면 보기에서는 빈 페이지를 클릭하거나 키보드 좌우 키로도 넘깁니다. 텍스트 선택과 캐릭터 버튼 조작은 넘김에서 제외합니다. 이동 화살표 버튼은 없습니다.
- 핀치 인, 페이지 상단 빈 공간 더블탭, 페이지의 `책 전체 보기`, 또는 `O` 키로 책 전체를 봅니다. 책갈피를 선택하거나 원하는 페이지를 누르거나 핀치 아웃하면 읽기로 돌아옵니다. `Escape`도 전체 보기를 닫습니다.
- `NE` 또는 `Home`은 첫 장으로 돌아갑니다. `닫기`는 실제 표지를 닫고, `펼치기` 또는 닫힌 책 클릭으로 다시 엽니다.
- 책갈피는 책 아래에 끼워져 있습니다. 현재 카테고리만 종이 위로 드러나고 나머지는 종이층 아래 끝부분을 눌러 이동합니다. 전체·일상·판타지·아포칼립스·센티넬·시뮬레이션·콜라보·기타 순이며, 전체는 NE·도감이 함께 있는 첫 왼쪽 페이지로 이동합니다.
- 캐릭터는 한 페이지 최대 12명입니다. 공간이 부족하면 수를 줄이고 페이지를 추가합니다. 항목 수가 적어도 카드 크기는 동일합니다. 이미지 틀은 2:3이고 `object-fit: cover`를 사용합니다.
- 화면 회전이나 책을 닫았다 다시 펼칠 때는 카테고리와 콘텐츠 ID로 위치를 유지합니다. 사이트에 새로 접속하거나 새로고침하면 전체의 첫 왼쪽 페이지에서 시작합니다. 기존 저장 키나 데이터는 삭제하지 않습니다.

## 데이터

기존 저장소는 **캐릭터 도감**입니다. 검색, 프롬프트 복사 버튼, 편집, 프롬프트 저장 기능은 원래 존재하지 않았습니다. 현재 `characters.js`에는 사용자가 제공한 세아·주이를 일상 카테고리에 등록했습니다. 전체에도 같은 레코드가 표시됩니다. 세계관 설명은 비어 있으며, 검증용 캐릭터는 배포 파일에 포함하지 않습니다.

`catalog.characters` 배열에 등록합니다. 배열 순서가 색인 및 각 카테고리 안의 순서입니다. ID는 고유하고 안정적으로 유지하세요.

```js
{
  id: 'character-001',
  name: '캐릭터 이름',
  categories: ['fantasy'],
  image: './images/character-001.webp',
  position: '50% 50%',
  description: '캐릭터 설정',
  url: 'https://example.com/'
}
```

카테고리 키는 `daily`, `fantasy`, `apocalypse`, `sentinel`, `simulation`, `collab`, `other`이며 복수 지정이 가능합니다. 전체 색인과 각 카테고리는 같은 원본 레코드를 참조합니다. 같은 캐릭터가 전체 색인과 해당 카테고리에 각각 나타나는 것은 의도된 구조이며, 한 섹션 안에서 중복 생성하지 않습니다.

`image`는 프로젝트 상대 경로나 HTTPS URL, `position`은 크롭 중심입니다. `description`, `url`은 생략할 수 있습니다. `catalog.worlds`에 세계관 설명을 등록합니다. 이 파일에 넣는 내용은 공개됩니다.

## 구조

| 파일 | 책임 |
| --- | --- |
| `index.html`, `style.css` | 하나의 책, 독립 표지/제본/종이층, 화면 및 재질 |
| `app.js` | 상태 전이, 입력, 카메라, 입장, 재배치, 위치 보존 |
| `book-audio.mjs`, `petal-nocturne.mp3` | 오리지널 배경음악 Petal Nocturne (Dream Mix)의 반복 재생, 두 음량과 음소거 관리 |
| `book-foley.mjs` | 잠금쇠와 표지, 종이, 시점 이동, 확대·축소, 책갈피, 포토카드 효과음 합성 |
| `book-layout.mjs` | CSS 픽셀 기반 책 규격, 카드 수, 카메라, 종이층 두께 |
| `catalog-core.mjs` | 연속된 페이지 생성, 카테고리 위치, 콘텐츠 ID 복원 |
| `book-render.mjs` | 실제 HTML 페이지, 캐릭터 상세 창, 소속 페이지가 있는 책갈피 |
| `page-turn.mjs` | 앞/뒤 면을 가진 연결된 종이 조각, 곡률, 그림자, 책갈피 부착 |
| `characters.js` | 캐릭터 원본 데이터 및 카테고리별 세계관 설명 |

겉표지에는 `luna-cover.svg`, 첫 장에는 `moon-key.svg`, 사진첩에는 `crescent.svg`를 사용합니다. `star-frame.svg`의 모서리는 비율을 유지한 채 가장자리 선만 늘어납니다. `night-sky.svg`, `stardust.svg`, `twinkle.svg`, `keyhole.svg`가 궤적과 별빛, 열쇠 구멍 장식을 담당합니다. 동작 줄이기 설정에서는 열쇠의 움직임, 별똥별과 반짝임도 정지합니다.

`wood.webp`, `paper.webp`와 카테고리 문양을 그대로 사용하며, 예전 표지인 `cover.webp`를 포함해 기존 에셋을 보존합니다.

## 개발 및 검증

Node.js 20 이상을 권장합니다. 앱 자체는 빌드 없이 실행할 수 있습니다.

```sh
node scripts/serve.mjs
node --test tests/core.test.mjs
node scripts/build.mjs
```

미리보기는 `http://127.0.0.1:4173/`입니다. `/preview/`도 같은 파일을 제공하여 저장소 하위 경로를 검사합니다.

브라우저 검사는 개발 의존성을 설치한 뒤 실행합니다.

```sh
npm install
npx playwright install chromium firefox webkit
npm run test:browser
npm run test:touch
npm run test:turn
npm run test:album
npm run test:portrait
node tests/audio.mjs
npm run test:deploy
```

브라우저 검사에는 미리보기 서버가 실행 중이어야 합니다. `test:deploy`는 빌드된 `dist/`용 서버를 자체 시작/종료합니다. `BROWSER=webkit` 또는 `BROWSER=firefox` 환경변수로 엔진을 선택합니다. 기존 브라우저를 쓰려면 `BROWSER_EXECUTABLE`, 별도 설치된 Playwright를 쓰려면 `PLAYWRIGHT_MODULE`을 지정합니다. Windows PowerShell에서는 `$env:BROWSER='webkit'` 형식입니다.

`tests/browser.mjs`는 요청된 35개 해상도 입력(중복 제외 34종), 넘김, 책갈피, 회전, HTML 선택, 핀치를 검사합니다. `tests/touch.mjs`는 Chromium CDP 터치 입력과 반복 이동 후 임시 DOM 해제를 검사합니다. `tests/turn-visual.mjs`는 일반 PC·모바일·8K의 실제 넘김 중간 프레임을 검사합니다. 결과와 스크린샷은 Git에서 제외되는 `artifacts/`에 저장합니다.

`tests/audio.mjs`는 Web Audio를 지원하는 브라우저에서 음원과 효과음 신호, 음량 분리, 음소거, 설정 복원과 화면 회전을 검사합니다. Web Audio가 없으면 HTML 오디오로 배경음악만 지원하고 설정 패널 동작을 검사합니다.

## GitHub Pages

기존 README의 `main` 브랜치 루트 게시 구조와 `.nojekyll`을 유지합니다. 저장소에는 별도의 `.github/workflows` 파일이 없으며, 공개 Actions 조회에서 GitHub의 `pages-build-deployment` 동적 워크플로가 활성화되어 있습니다. 관리자 전용 Pages 설정은 공개 API로 확인할 수 없었습니다.

소스 루트 그대로 게시하거나 `node scripts/build.mjs`로 만든 `dist/`의 **내용**을 정적 호스팅 루트에 배치할 수 있습니다. 스크립트·스타일·이미지 경로는 상대 경로입니다. 빌드 결과에는 테스트 코드와 테스트 데이터가 들어가지 않습니다. `main`에 반영하면 기존 GitHub Pages 워크플로가 운영 사이트를 배포합니다.

상세 변경 내역, 실제 검증 결과 및 한계는 [구현 보고서](docs/IMPLEMENTATION.md)를 참고하세요.

제목 페이지의 새 문양은 sigil-*.png 8개입니다. 캐릭터 원본은 portrait-sea.png, portrait-jui.png이며 제공된 파일을 변형 없이 복사했습니다.
