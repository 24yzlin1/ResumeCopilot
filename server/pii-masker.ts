// Local, best-effort PII masking for resume text before it reaches the model.
// Order matters: an 18-digit ID would otherwise be caught by the bank card
// pattern, so replace IDs first.

interface MaskRule {
  pattern: RegExp;
  replacement: string;
}

const maskRules: MaskRule[] = [
  {
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    replacement: "[EMAIL]",
  },
  {
    pattern: /(?<!\d)\d{17}[\dXx](?!\d)/g,
    replacement: "[ID]",
  },
  {
    pattern: /(?<!\d)\d{16,19}(?!\d)/g,
    replacement: "[BANK_CARD]",
  },
  {
    pattern: /(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d{9}(?!\d)/g,
    replacement: "[PHONE]",
  },
];

export interface MaskResult {
  text: string;
  maskedCount: number;
}

export function maskPii(text: string): MaskResult {
  let maskedText = text;
  let maskedCount = 0;

  for (const rule of maskRules) {
    maskedText = maskedText.replace(rule.pattern, () => {
      maskedCount += 1;
      return rule.replacement;
    });
  }

  return { text: maskedText, maskedCount };
}
