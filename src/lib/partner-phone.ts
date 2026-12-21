export function parsePartnerPhone(value: unknown): string | null | false {
  if (value == null) return null;
  if (typeof value !== 'string' || value.length > 64) return false;
  if (!value.trim()) return null;
  const number = value.trim()
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[\s()-]/g, '');
  return /^\+?\d{3,15}$/.test(number) ? number : false;
}
