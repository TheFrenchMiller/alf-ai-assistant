/**
 * Normaliseur phonétique français pour Pocket TTS (zéro dépendance).
 * Convertit les nombres, devises, pourcentages, heures, versions, unités et symboles
 * en français naturel parlé avant envoi au moteur de synthèse vocale.
 */

const UNITS = [
  "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
  "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize",
];

const TENS = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

function underHundred(n: number): string {
  if (n < 17) return UNITS[n];
  if (n < 20) return `dix-${UNITS[n - 10]}`;
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (t === 7) {
    if (u === 1) return "soixante et onze";
    return `soixante-${underHundred(10 + u)}`;
  }
  if (t === 9) {
    return `quatre-vingt-${underHundred(10 + u)}`;
  }
  if (t === 8) {
    return u === 0 ? "quatre-vingts" : `quatre-vingt-${UNITS[u]}`;
  }
  if (u === 0) return TENS[t];
  if (u === 1) return `${TENS[t]} et un`;
  return `${TENS[t]}-${UNITS[u]}`;
}

function underThousand(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h === 0) return underHundred(rem);
  const hWord = h === 1 ? "cent" : `${UNITS[h]} cent`;
  if (rem === 0) return h > 1 ? `${hWord}s` : hWord;
  return `${hWord} ${underHundred(rem)}`;
}

export function numberToFrench(n: number): string {
  if (!Number.isFinite(n)) return "";
  if (n < 0) return `moins ${numberToFrench(-n)}`;
  const int = Math.floor(n);
  if (int < 1000) return underThousand(int);
  if (int < 1_000_000) {
    const k = Math.floor(int / 1000);
    const rem = int % 1000;
    const kWord = k === 1 ? "mille" : `${underThousand(k)} mille`;
    return rem === 0 ? kWord : `${kWord} ${underThousand(rem)}`;
  }
  if (int < 1_000_000_000) {
    const m = Math.floor(int / 1_000_000);
    const rem = int % 1_000_000;
    const mWord = m === 1 ? "un million" : `${underThousand(m)} millions`;
    return rem === 0 ? mWord : `${mWord} ${numberToFrench(rem)}`;
  }
  return String(int).split("").map((d) => UNITS[Number(d)] || d).join(" ");
}

function decimalToFrench(raw: string): string {
  const cleaned = raw.replace(/\s+/g, "").replace(",", ".");
  const parts = cleaned.split(".");
  if (parts.length === 1) return numberToFrench(Number(parts[0]));
  const left = numberToFrench(Number(parts[0]));
  const rightStr = parts[1];
  if (rightStr.length <= 2 && !rightStr.startsWith("0")) {
    return `${left} virgule ${numberToFrench(Number(rightStr))}`;
  }
  const digits = rightStr.split("").map((d) => UNITS[Number(d)] || d).join(" ");
  return `${left} virgule ${digits}`;
}

export function normalizeFrenchForSpeech(input: string): string {
  let s = String(input || "");

  // 1. Strip code blocks, markdown links, bare URLs, inline formatting
  s = s.replace(/```[\s\S]*?```/g, " bloc de code ");
  s = s.replace(/`([^`]+)`/g, "$1");
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1");
  s = s.replace(/https?:\/\/\S+/g, "");
  s = s.replace(/[*_~#>]+/g, " ");

  // 2. Remove emojis / pictographs
  s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ");

  // 3. Semantic versions (e.g. 2.3.12 -> deux point trois point douze)
  s = s.replace(/\b(\d+)\.(\d+)\.(\d+)\b/g, (_m, a, b, c) =>
    `${numberToFrench(Number(a))} point ${numberToFrench(Number(b))} point ${numberToFrench(Number(c))}`
  );

  // 4. Times: 17h30 / 17h / 17:30
  s = s.replace(/\b(\d{1,2})\s*[hH:]\s*(\d{2})\b/g, (_m, h, min) => {
    const hn = Number(h);
    const mn = Number(min);
    const hLabel = hn === 1 ? "une heure" : `${numberToFrench(hn)} heures`;
    return mn === 0 ? hLabel : `${hLabel} ${numberToFrench(mn)}`;
  });
  s = s.replace(/\b(\d{1,2})\s*[hH]\b/g, (_m, h) => {
    const hn = Number(h);
    return hn === 1 ? "une heure" : `${numberToFrench(hn)} heures`;
  });

  // 5. Currency: 12,50 € / 300 € / $50
  s = s.replace(/(\d+[\d\s]*(?:[.,]\d{1,2})?)\s*€/g, (_m, num) => {
    const clean = String(num).replace(/\s+/g, "").replace(",", ".");
    const [e, c] = clean.split(".");
    const en = Number(e);
    const euroWord = en === 1 ? "euro" : "euros";
    if (!c || Number(c) === 0) return `${numberToFrench(en)} ${euroWord}`;
    return `${numberToFrench(en)} ${euroWord} ${numberToFrench(Number(c.padEnd(2, "0").slice(0, 2)))}`;
  });
  s = s.replace(/(\d+[\d\s]*(?:[.,]\d{1,2})?)\s*\$/g, (_m, num) =>
    `${decimalToFrench(num)} dollars`
  );

  // 6. Percentages
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*%/g, (_m, num) => `${decimalToFrench(num)} pour cent`);

  // 7. Common tech / media units
  s = s.replace(/(\d+)\s*[x×]\s*(\d+)/gi, (_m, a, b) =>
    `${numberToFrench(Number(a))} par ${numberToFrench(Number(b))}`
  );
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*Mo\b/gi, (_m, n) => `${decimalToFrench(n)} mégaoctets`);
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*Go\b/gi, (_m, n) => `${decimalToFrench(n)} gigaoctets`);
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*Ko\b/gi, (_m, n) => `${decimalToFrench(n)} kilooctets`);
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*ms\b/gi, (_m, n) => `${decimalToFrench(n)} millisecondes`);
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*px\b/gi, (_m, n) => `${decimalToFrench(n)} pixels`);
  s = s.replace(/\bpx\b/gi, "pixels");

  // 8. Ratios like 14/17
  s = s.replace(/\b(\d+)\s*\/\s*(\d+)\b/g, (_m, a, b) =>
    `${numberToFrench(Number(a))} sur ${numberToFrench(Number(b))}`
  );

  // 9. Standalone decimals & integers (including thousand-separated like 1 200)
  s = s.replace(/\b\d{1,3}(?: \d{3})+\b/g, (m) => numberToFrench(Number(m.replace(/\s+/g, ""))));
  s = s.replace(/\b\d+[.,]\d+\b/g, (m) => decimalToFrench(m));
  s = s.replace(/\b\d+\b/g, (m) => numberToFrench(Number(m)));

  // 10. Symbols & separators
  s = s.replace(/[→⇒➜]/g, ", ");
  s = s.replace(/[·•|—–]/g, ", ");
  s = s.replace(/&/g, " et ");
  s = s.replace(/\+/g, " plus ");
  s = s.replace(/=/g, " égale ");
  s = s.replace(/@/g, "arobase ");
  s = s.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");

  // 11. Tidy whitespace and punctuation
  s = s.replace(/\s+,/g, ",");
  s = s.replace(/,\s*,+/g, ", ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}
