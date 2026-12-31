/** 받침에 맞춰 "로"나 "으로"를 붙인다. 보류로, 불합격으로 */
export const withRo = (word: string) => {
  const last = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
  return `${word}${last === 0 || last === 8 ? "로" : "으로"}`;
};
