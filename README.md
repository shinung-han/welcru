# Welcru

현장직 채용을 결원부터 정착까지 잇는 채용 운영 서비스입니다. 개인 포트폴리오이며, 나오는 사업장과 사람은 모두 가상입니다.

빈자리 확인, 공고, 지원자 추가, 근무 조건 묻기, 자리 맞추기, 문자, 통화, 면접, 비교, 소장 확인, 결과 안내, 입사 뒤 30일, 주간 보고까지 이어집니다. 문자는 앱이 보내지 않습니다. 문구를 준비해 주면 관리자가 자기 휴대폰으로 보내고 표시합니다. 바꾼 내용은 보는 사람의 브라우저에만 저장됩니다.

## 실행

Node.js 22가 필요합니다. 이 폴더에서 실행합니다.

```
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

로그인 없이 둘러보려면 `/demo` 주소를 엽니다. 부소장으로 들어가 배치판과 짧은 안내가 나옵니다. 가상 계정(`deputy`, `director`, 비밀번호 `welcru2027`)으로 로그인해도 됩니다.

완성본과 같은 속도로 보려면 `npm run preview`를 쓴다. 코드를 바꾸면 다시 실행해야 한다.

## 선택 설정

직접 고른 캡처나 양식이 없는 글을 읽을 때, 받은 답장과 면접 메모를 AI로 나누거나 업무일지 메모를 정리할 때만 필요합니다. 없어도 예시 자료로 전부 눌러 볼 수 있습니다. 이 폴더에 `.env.local` 파일을 만들고 넣습니다. 이 파일은 GitHub에 올라가지 않습니다.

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

AI가 지원자 답장을 얼마나 바르게 읽는지 재려면 `npm run ai-test`를 실행합니다. 먼저 예상 금액을 보여 주고, 진행할지 묻습니다. 방법은 [eval/reply/README.md](eval/reply/README.md)에 있습니다.

예시 엑셀을 다시 만들 때는 `npx tsx scripts/make-samples.mts`를 실행합니다.

## 문서

- [DESIGN.md](DESIGN.md): 디자인 규칙
- [docs/foundation.md](docs/foundation.md): 가상 데이터와 계산 규칙
- [docs/portfolio/ai-reply-test.md](docs/portfolio/ai-reply-test.md): AI 정확도 시험을 소개할 때 쓸 재료
