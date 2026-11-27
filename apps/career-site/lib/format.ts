export function formatDate(value?: string | null, lang: 'vi' | 'en' = 'vi'): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatMoney(value?: number | null): string {
  if (value === undefined || value === null) return '—';
  return `${new Intl.NumberFormat('vi-VN').format(value)} ₫`;
}

export function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function lines(text?: string | null): string[] {
  return (text ?? '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s*•\-–]+/, '').trim())
    .filter(Boolean);
}

export const MAX_CV_BYTES = 5 * 1024 * 1024;
const CV_EXT = ['.pdf', '.doc', '.docx'];

/** Returns a Vietnamese error message or null when the file is acceptable. */
export function validateCv(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!CV_EXT.some((e) => name.endsWith(e))) {
    return 'Chỉ hỗ trợ tệp định dạng PDF, DOC, DOCX có dung lượng tối đa 5MB. Hãy lưu CV dưới một trong các định dạng này rồi chọn lại.';
  }
  if (file.size > MAX_CV_BYTES) {
    return `File nặng ${formatBytes(file.size)}, vượt giới hạn 5 MB. Hãy nén file rồi thử lại.`;
  }
  if (file.size === 0) return 'File trống. Hãy chọn lại file CV khác.';
  return null;
}

export function validPhone(raw: string): boolean {
  const p = raw.replace(/[\s.\-()]/g, '');
  return /^(\+84|0)\d{9,10}$/.test(p) || /^\+\d{8,15}$/.test(p);
}

export function validEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}
