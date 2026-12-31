# Welcru

현장직 채용을 결원부터 정착까지 잇는 채용 운영 서비스입니다. 개인 포트폴리오이며, 나오는 사업장과 사람은 모두 가상입니다.

지금은 1차 제작까지 되어 있습니다: 로그인과 체험 안내, 배치판, 근무표와 설정, 공고, 지원자 추가, 사전 질문, 자리 맞추기. 바꾼 내용은 보는 사람의 브라우저에만 저장됩니다.

## 실행

Node.js 22가 필요합니다. 이 폴더에서 실행합니다.

```
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

## 선택 설정

직접 고른 캡처나 양식이 없는 글을 AI로 읽을 때만 필요합니다. 없어도 예시 자료로 전부 눌러 볼 수 있습니다. 이 폴더에 `.env.local` 파일을 만들고 넣습니다. 이 파일은 GitHub에 올라가지 않습니다.

```
ANTHROPIC_API_KEY=발급받은 키
AI_DAILY_LIMIT=30
```

`AI_DAILY_LIMIT`은 하루에 읽는 횟수입니다. 서버가 다시 켜지면 0부터 세므로, 공개하기 전에는 Claude Console에서 사용 금액 한도도 정해야 합니다.

## 검사

```
npm test
npm run typecheck
npm run lint
npm run build
```

예시 엑셀을 다시 만들 때는 `npx tsx scripts/make-samples.mts`를 실행합니다.

## 문서

- [DESIGN.md](DESIGN.md): 디자인 규칙
- [docs/foundation.md](docs/foundation.md): 가상 데이터와 계산 규칙
