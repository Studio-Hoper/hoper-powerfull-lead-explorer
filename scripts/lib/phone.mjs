/**
 * Normalize Indonesian business phone numbers.
 * Does not verify WhatsApp; only creates a wa.me candidate for mobile numbers.
 */
export function normalizePhone(raw) {
  const rawValue = raw == null ? "" : String(raw).trim();
  if (!rawValue) {
    return {
      raw: rawValue,
      local: null,
      e164: null,
      wa_link: null,
      is_mobile: false,
      valid: false
    };
  }

  let digits = rawValue.replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (digits.startsWith("62")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);

  // A few sources render +62 0 812...; remove a stray trunk zero.
  if (digits.startsWith("0")) digits = digits.slice(1);

  const valid = /^\d{7,13}$/.test(digits);
  const isMobile = /^8\d{8,11}$/.test(digits);
  return {
    raw: rawValue,
    local: digits || null,
    e164: digits ? `+62${digits}` : null,
    wa_link: isMobile ? `https://wa.me/62${digits}` : null,
    is_mobile: isMobile,
    valid
  };
}
