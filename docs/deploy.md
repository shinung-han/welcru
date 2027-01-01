# 인터넷에 공개하기

Vercel의 무료 요금제(Hobby)에 올린다. 이 앱은 Next.js라 따로 바꿀 것이 없고, 서버는 서울(`vercel.json`의 `icn1`)에서 돈다. Hobby는 개인 프로젝트용 요금제이므로, 실제 사업에 쓰게 되면 약관을 다시 확인한다. 메뉴 이름은 바뀔 수 있다.

키는 아래 2번과 3번의 입력 칸에만 넣는다. 채팅, 문서, GitHub에는 적지 않는다.

## 1. Claude Console에서 금액 한도와 키 만들기

1. https://platform.claude.com/settings/workspaces 에서 "Create workspace"를 눌러 `welcru-public`을 만든다. 시험에 쓰던 키와 나누면 공개 체험판이 쓴 돈만 따로 막고 볼 수 있다.
2. 만든 작업 공간의 "Spend limits"에서 월 한도를 정한다. 처음에는 10달러를 권한다. 답장 읽기는 한 번에 약 0.007달러라 하루 30번을 매일 다 써도 한 달에 7달러가 안 된다. 캡처 읽기는 더 들 수 있고 비용을 재지 않았다.
3. https://platform.claude.com/settings/keys 에서 작업 공간을 `welcru-public`으로 고르고 "Create key"를 누른다. 키는 한 번만 보이므로 2번을 마칠 때까지 창을 닫지 않는다.

## 2. Vercel에 저장소 연결하기

1. https://vercel.com/new 에서 GitHub의 `welcru`를 골라 "Import"를 누른다. 보이지 않으면 GitHub 권한 설정에서 이 저장소를 더한다.
2. "Environment Variables"에 두 가지를 넣는다.
   - `ANTHROPIC_API_KEY`: 1번에서 만든 키
   - `AI_DAILY_LIMIT`: `30`
3. "Deploy"를 누른다. 이때는 아직 AI가 꺼져 있다. 횟수를 셀 곳이 없으면 AI를 쓰지 않게 만들었기 때문이다.

## 3. 하루 횟수를 셀 저장소 붙이기

1. https://vercel.com/marketplace/upstash 에서 "Install"을 누르고 Redis와 무료(Free) 요금제를 고른다. 지역은 서울이나 도쿄처럼 가까운 곳으로 한다.
2. 방금 만든 `welcru` 프로젝트에 연결한다. `KV_REST_API_URL`과 `KV_REST_API_TOKEN`이 저절로 들어간다.
3. 프로젝트의 "Deployments"에서 맨 위 배포의 점 세 개를 눌러 "Redeploy"를 한다. 새 값은 다시 배포해야 쓰인다.

## 4. 확인하기

1. 로그인하지 않은 브라우저(시크릿 창)로 주소를 연다.
2. 지원자의 "조건 기록"에서 "예시 답장"과 "항목 나누기"를 누른다. "AI가 나눴습니다"가 나오고 주말 칸이 비어 있으면 된다.
3. 다 썼을 때의 안내는 `AI_DAILY_LIMIT`을 `1`로 바꿔 다시 배포하고 두 번 눌러 본다. 확인한 뒤 `30`으로 되돌려 다시 배포한다.

## 공개한 뒤

- main에 올릴 때마다 공개 주소도 저절로 바뀐다.
- AI를 급히 끄려면 `AI_DAILY_LIMIT`을 `0`으로 바꿔 다시 배포하거나 Claude Console에서 키를 지운다.
- "AI를 쓸 수 없습니다"가 계속 나오면 Vercel의 "Logs"에서 `daily-limit`을 찾는다. 저장소가 연결되지 않았거나 답하지 않는 것이다.
