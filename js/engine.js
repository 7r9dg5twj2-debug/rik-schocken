export function randDie() {
  return Math.floor(Math.random() * 6) + 1;
}

export function capDeckel(amount, available) {
  return Math.max(0, Math.min(amount, available));
}

export function evaluateHand(dice = [], opts = {}) {
  if (!Array.isArray(dice) || dice.length !== 3) {
    return { rank: 0, deckel: 0, label: "–", isSchockAus: false, isSchock: false, isJenny: false, isStreet: false, isSmallStreet: false };
  }

  const held = Array.isArray(opts.held) ? opts.held : [false, false, false];
  const hadHeldOne = Boolean(opts.hadHeldOne) || dice.some((v, i) => v === 1 && held[i]);
  const prevHand = opts.prevHand || null;

  const sorted = [...dice].sort((a, b) => b - a);
  const [a, b, c] = sorted;
  const ones = dice.filter((d) => d === 1).length;

  // Schock Aus (1-1-1)
  if (a === 1 && b === 1 && c === 1) {
    return {
      rank: 10000,
      deckel: 13,
      label: "SCHOCK AUS!",
      isSchockAus: true,
      isSchock: true,
      isJenny: false,
      isStreet: false,
      isSmallStreet: false
    };
  }

  // Schock (zwei Einsen + dritter Würfel)
  if (ones === 2) {
    const kicker = sorted.find((d) => d !== 1) ?? 2;
    const isDoof = kicker === 2;
    return {
      rank: 8000 + kicker * 100,
      deckel: kicker,
      label: isDoof ? "SCHOCK DOOF!" : `SCHOCK ${kicker}!`,
      isSchockAus: false,
      isSchock: true,
      isJenny: false,
      isStreet: false,
      isSmallStreet: false
    };
  }

  // Schutz: War vorher schon ein echter Schock (nicht Doof) erreicht, nicht abrutschen lassen
  if (prevHand?.isSchock && !/DOOF/i.test(prevHand.label || "") && ones < 2) {
    return { ...prevHand };
  }

  // Jenny (Dreierpasch 2..6)
  if (a === b && b === c && a >= 2) {
    return {
      rank: 6000 + a * 100,
      deckel: 3,
      label: `Jenny ${a}${a}${a}`,
      isSchockAus: false,
      isSchock: false,
      isJenny: true,
      isStreet: false,
      isSmallStreet: false
    };
  }

  // Straße (nur wenn KEINE 1 vorher draußen gelassen wurde)
  const uniqueAsc = [...new Set(dice)].sort((x, y) => x - y);
  const isConsecutive3 = uniqueAsc.length === 3 && uniqueAsc[2] - uniqueAsc[0] === 2;
  if (isConsecutive3 && !hadHeldOne) {
    const isSmall = uniqueAsc[0] === 1 && uniqueAsc[1] === 2 && uniqueAsc[2] === 3;
    return {
      rank: 4000 + uniqueAsc[2] * 100,
      deckel: 2,
      label: isSmall ? `Kleine Straße ${c}${b}${a}` : `Straße ${c}${b}${a}`,
      isSchockAus: false,
      isSchock: false,
      isJenny: false,
      isStreet: true,
      isSmallStreet: isSmall
    };
  }

  // Hausnummer / Wundertüte
  const num = Number(`${a}${b}${c}`);
  return {
    rank: 1000 + num,
    deckel: 1,
    label: `Hausnummer ${num}`,
    isSchockAus: false,
    isSchock: false,
    isJenny: false,
    isStreet: false,
    isSmallStreet: false
  };
}

export function compareHands(a, b) {
  const pa = a?.overRolled ? -1 : (a?.hand?.rank ?? 0);
  const pb = b?.overRolled ? -1 : (b?.hand?.rank ?? 0);
  return pa - pb;
}
