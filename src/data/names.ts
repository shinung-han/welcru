/** 가상 이름. 성과 이름을 순서대로 짝지어 매번 같은 결과가 나온다. */
const FAMILY = ["강", "고", "구", "권", "노", "도", "류", "문", "민", "방", "배", "변", "서", "선", "성", "소", "손", "송", "신", "안", "양", "여", "염", "오", "우", "원", "유", "윤", "은", "임", "장", "전", "정", "제", "조", "주", "지", "진", "차", "채", "천", "최", "추", "표", "하", "허", "현", "홍", "황"];
const GIVEN = ["가람", "나래", "누리", "다솜", "단비", "라온", "로운", "마음", "미르", "보람", "빛나", "새벽", "샛별", "소담", "슬기", "시내", "아람", "여울", "예솔", "온유", "우솔", "이랑", "잔디", "주아", "지음", "찬솔", "초롱", "태오", "푸름", "하람", "한결"];

export function makeNames(count: number, taken: string[]): string[] {
  const used = new Set(taken);
  const names: string[] = [];
  // 49와 31은 서로소라 1,519명까지 겹치지 않는다.
  for (let i = 0; names.length < count; i += 1) {
    const name = FAMILY[(i * 5) % FAMILY.length] + GIVEN[(i * 7) % GIVEN.length];
    if (!used.has(name)) names.push(name);
  }
  return names;
}
