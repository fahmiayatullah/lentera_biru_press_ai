export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function parseTargetWordCount(wordLength: string, fallback = 500): number {
  const normalized = wordLength.replace(/[.,]/g, '');
  const match = normalized.match(/\d+/);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[0], 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(2500, Math.max(100, parsed));
}

export function isWithinWordTarget(actualWords: number, targetWords: number): boolean {
  if (actualWords <= 0 || targetWords <= 0) return false;
  const margin = Math.max(15, Math.round(targetWords * 0.1));
  return actualWords >= Math.max(60, targetWords - margin) && actualWords <= targetWords + margin;
}

export function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}
