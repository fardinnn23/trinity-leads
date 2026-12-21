export function normalizeMalaysianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('60')) return digits;
  if (digits.startsWith('0')) return `60${digits.slice(1)}`;
  return `60${digits}`;
}

export function isMalaysianLandline(normalized: string): boolean {
  return /^60[3456789]/.test(normalized);
}

export function buildWhatsAppLink(normalizedPhone: string, message: string): string {
  if (!normalizedPhone) return '#';
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
