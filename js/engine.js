export const randDie = () => Math.floor(Math.random() * 6) + 1;

export function evaluateHand(dice) {
  const s = [...dice].sort((a, b) => a - b);
  const [a, b, c] = s;
  const ones = s.filter((x) => x === 1).length;

  if (ones === 3) {
    return { rank: 5000, deckel: 13, label: "SCHOCK AUS!", isSchockAus: true, isSchock: true, schockVal: 1 };
  }
  if (ones === 2) {
    const other = s.find((x) => x !== 1);
    const label = other === 2 ? "SCHOCK DOOF (2)!" : `SCHOCK ${other}!`;
    return { rank: 4000 + other, deckel: other, label, isSchock: true, schockVal: other };
  }
  if (a === b && b === c) {
    return { rank: 3000 + a, deckel: 3, label: `Jenny ${a}${a}${a}`, isJenny: true };
  }
  if (a + 1 === b && b + 1 === c) {
    const isSmall = a === 1 && b === 2 && c === 3;
    return {
      rank: 2000 + c, deckel: 2,
      label: isSmall ? "Kleine Straße 321" : `Straße ${c}${b}${a}`,
      isStreet: true, isSmallStreet: isSmall
    };
  }
  const d = [...dice].sort((x, y) => y - x);
  const num = d[0] * 100 + d[1] * 10 + d[2];
  return { rank: 1000 + num, deckel: 1, label: `Hausnummer ${num}` };
}

export function compareHands(pA, pB) {
  if (pA.overRolled && !pB.overRolled) return -1;
  if (!pA.overRolled && pB.overRolled) return 1;
  if (pA.hand.rank !== pB.hand.rank) return pA.hand.rank - pB.hand.rank;
  return pB.finishOrder - pA.finishOrder; // "Mit ist shit": früher dran = besser
}

export function capDeckel(amount, available) {
  return Math.max(0, Math.min(amount, available));
}
