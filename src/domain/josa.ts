/** 받침에 맞춰 "로"나 "으로"를 붙인다. 보류로, 불합격으로. 영어 글자로 끝나면 읽는 소리를 따른다. D로, N으로 */
export const withRo = (word: string) => {
  if (/[a-z]$/i.test(word)) return `${word}${/[mn]$/i.test(word) ? "으로" : "로"}`;
  const last = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
  return `${word}${last === 0 || last === 8 ? "로" : "으로"}`;
};
