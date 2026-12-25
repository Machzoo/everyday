// 아데나 가격의 기준이 되는 베리 개수.
export const BERRY_UNIT = 10000;

// berries는 적힌 묶음 하나를 사는 베리 가격입니다. 가격을 아직 모르면 null.
export const ITEMS = [
  { name: "프리미엄 버프 물약", berries: 350 },
  { name: "신비한 날개깃털 [50]", berries: 50 },
  { name: "기안의 두루마리", berries: 3000 },
  { name: "칼바스의 두루마리", berries: 3000 },
  { name: "영혼석 파편 [300]", berries: 1500 },
  { name: "혈석 파편 [300]", berries: 1500 },
  { name: "빈 주문서 [레벨 4]", berries: null },
  { name: "카리프의 고급 주머니 [에메랄드]", berries: 20 },
  { name: "카리프의 고급 주머니 [루비]", berries: 20 },
  { name: "카리프의 고급 주머니 [다이아몬드]", berries: 20 },
  { name: "카리프의 고급 주머니 [사파이어]", berries: 20 },
  { name: "용기의 결정", berries: 500 },
];

// 입력한 글자에서 숫자만 읽습니다. 숫자가 없으면 null. 열두 자리까지는 계산이 정확합니다.
export function parseAdena(text) {
  const digits = text.replace(/\D/g, "").slice(0, 12);
  return digits ? Number(digits) : null;
}

// 베리 10,000개가 target 아데나일 때 berries개의 아데나. 1아데나 미만은 반올림합니다.
export function toAdena(berries, target) {
  if (berries === null || target === null) return null;
  return Math.round((berries * target) / BERRY_UNIT);
}
