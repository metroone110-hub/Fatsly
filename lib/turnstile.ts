export interface TurnstileVerificationResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

export function isTurnstileConfigured(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET_KEY?.trim() &&
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
  );
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string | null
): Promise<TurnstileVerificationResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!isTurnstileConfigured() || !secret) {
    return { ok: true, skipped: true };
  }

  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken) {
    return {
      ok: false,
      error: 'Vérification anti-bot requise. Veuillez valider le contrôle Cloudflare Turnstile.',
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secret);
    formData.append('response', cleanToken);
    if (remoteIp) {
      formData.append('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
      cache: 'no-store',
    });

    if (!res.ok) {
      return {
        ok: false,
        error: 'Échec de validation Cloudflare Turnstile.',
      };
    }

    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!data.success) {
      const codes = Array.isArray(data['error-codes']) ? data['error-codes'] : [];
      if (codes.includes('timeout-or-duplicate')) {
        return {
          ok: false,
          error:
            'La vérification anti-bot a expiré ou a déjà été utilisée. Veuillez la revalider.',
        };
      }
      return {
        ok: false,
        error: 'Contrôle anti-bot refusé. Veuillez réessayer.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Impossible de joindre le service anti-bot Cloudflare Turnstile.',
    };
  }
}
