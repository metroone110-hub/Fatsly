import crypto from 'node:crypto';
import { OtpPurpose } from './brevo';
import { getSessionSecret } from './server-store';

interface OtpTokenPayload {
  email: string;
  purpose: OtpPurpose;
  salt: string;
  codeHash: string;
  turnstileVerified?: boolean;
  exp: number;
}

const OTP_TTL_MS = 10 * 60 * 1000;

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtpCode(salt: string, code: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code.trim()}`).digest('hex');
}

export async function createOtpChallenge(
  email: string,
  purpose: OtpPurpose,
  code: string,
  turnstileVerified = false
): Promise<string> {
  const secret = await getSessionSecret();
  const salt = crypto.randomBytes(12).toString('hex');
  const payload: OtpTokenPayload = {
    email: email.trim().toLowerCase(),
    purpose,
    salt,
    codeHash: hashOtpCode(salt, code),
    turnstileVerified: Boolean(turnstileVerified),
    exp: Date.now() + OTP_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export async function verifyOtpChallenge(
  challengeToken: string | undefined,
  email: string,
  purpose: OtpPurpose,
  submittedCode: string | undefined
): Promise<{ ok: boolean; error?: string; turnstileVerified?: boolean }> {
  const token = typeof challengeToken === 'string' ? challengeToken.trim() : '';
  const code = typeof submittedCode === 'string' ? submittedCode.replace(/\s+/g, '') : '';

  if (!token || !token.includes('.')) {
    return {
      ok: false,
      error: 'Veuillez d’abord demander un code OTP par e-mail.',
    };
  }
  if (!/^\d{6}$/.test(code)) {
    return {
      ok: false,
      error: 'Saisissez un code OTP valide à 6 chiffres.',
    };
  }

  const secret = await getSessionSecret();
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, error: 'Jeton OTP invalide. Demandez un nouveau code.' };
  }

  let payload: OtpTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OtpTokenPayload;
  } catch {
    return { ok: false, error: 'Jeton OTP corrompu.' };
  }

  if (Date.now() > payload.exp) {
    return { ok: false, error: 'Code OTP expiré (10 min). Demandez un nouveau code.' };
  }
  if (payload.purpose !== purpose || payload.email !== email.trim().toLowerCase()) {
    return { ok: false, error: 'Ce code OTP ne correspond pas à cet e-mail.' };
  }

  const submittedHash = hashOtpCode(payload.salt, code);
  const hashA = Buffer.from(submittedHash, 'hex');
  const hashB = Buffer.from(payload.codeHash, 'hex');
  if (hashA.length !== hashB.length || !crypto.timingSafeEqual(hashA, hashB)) {
    return { ok: false, error: 'Code OTP incorrect.' };
  }

  return { ok: true, turnstileVerified: Boolean(payload.turnstileVerified) };
}
