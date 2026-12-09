const SYNTHETIC_DOMAIN = '@smartearning.app';

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
}

export type ParsedCredential =
  | {
      ok: true;
      kind: 'phone' | 'username' | 'email';
      authEmail: string;
      phone: string;
      handle: string;
    }
  | {
      ok: false;
      reason: 'empty' | 'invalid_phone' | 'invalid_format';
    };

export function parseMemberCredential(rawInput: string, allowRealEmail = false): ParsedCredential {
  const normalized = normalizeDigits(rawInput).trim();
  if (!normalized) {
    return { ok: false, reason: 'empty' };
  }

  // Real email (supported on sign-in for email/admin accounts)
  if (allowRealEmail && normalized.includes('@')) {
    const emailLower = normalized.toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
      return {
        ok: true,
        kind: 'email',
        authEmail: emailLower,
        phone: '',
        handle: emailLower,
      };
    }
    return { ok: false, reason: 'invalid_format' };
  }

  // Phone number (Bangladesh 11-digit mobile, optionally with +88 / dashes / spaces)
  const compactPhone = normalized.replace(/[\s()-]/g, '');
  if (/^[+0-9]+$/.test(compactPhone)) {
    const bdMatch = compactPhone.match(/^(?:\+?88)?(01[3-9][0-9]{8})$/);
    if (bdMatch && bdMatch[1]) {
      const phone = bdMatch[1];
      return {
        ok: true,
        kind: 'phone',
        authEmail: `p.${phone}${SYNTHETIC_DOMAIN}`,
        phone,
        handle: phone,
      };
    }
    return { ok: false, reason: 'invalid_phone' };
  }

  // Username: lowercase letters, digits, underscores (must include at least 1 letter)
  const usernameClean = normalized.replace(/^@+/, '').toLowerCase();
  if (/^[a-z0-9_]{3,24}$/.test(usernameClean) && /[a-z]/.test(usernameClean)) {
    return {
      ok: true,
      kind: 'username',
      authEmail: `u.${usernameClean}${SYNTHETIC_DOMAIN}`,
      phone: '',
      handle: `@${usernameClean}`,
    };
  }

  return { ok: false, reason: 'invalid_format' };
}

export function isSyntheticMemberEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return /^(p\.01[3-9][0-9]{8}|u\.[a-z0-9_]{3,24})@smartearning\.app$/.test(
    email.trim().toLowerCase(),
  );
}

export function formatMemberAccount(email: string, phone?: string): string {
  const lower = (email || '').trim().toLowerCase();
  if (lower.startsWith('p.') && lower.endsWith(SYNTHETIC_DOMAIN)) {
    return lower.slice(2, -SYNTHETIC_DOMAIN.length);
  }
  if (lower.startsWith('u.') && lower.endsWith(SYNTHETIC_DOMAIN)) {
    const username = `@${lower.slice(2, -SYNTHETIC_DOMAIN.length)}`;
    return phone ? `${username} · ${phone}` : username;
  }
  return email;
}
