import { Order, RestockAlert } from './types';

interface BrevoSendResult {
  sent: boolean;
  skipped?: boolean;
  messageId?: string;
  error?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(amount))} FCFA`;
}

function getAppOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'https://fatsly.metroone110.workers.dev';
  return raw.replace(/\/+$/, '');
}

function resolveBrevoApiKey(): string {
  const raw = process.env.BREVO_API_KEY?.trim() || '';
  if (!raw) return '';
  if (raw.startsWith('xkeysib-') || raw.startsWith('xsmtpsib-')) {
    return raw;
  }
  try {
    const decoded = Buffer.from(raw, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded) as { api_key?: string };
    if (typeof parsed.api_key === 'string' && parsed.api_key.trim()) {
      return parsed.api_key.trim();
    }
  } catch {
    // Use raw value if not base64 MCP JSON
  }
  return raw;
}

async function sendBrevoEmail(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
}): Promise<BrevoSendResult> {
  const apiKey = resolveBrevoApiKey();
  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim() || 'commandes@fatsly.ci';
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'FATSLY Studio';

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [
          {
            email: params.toEmail,
            name: params.toName || params.toEmail,
          },
        ],
        subject: params.subject,
        htmlContent: params.htmlContent,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('Brevo send failed:', res.status, errText.slice(0, 200));
      return { sent: false, error: `Brevo HTTP ${res.status}` };
    }

    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { sent: true, messageId: data.messageId };
  } catch (err) {
    console.warn('Brevo network error:', err instanceof Error ? err.message : 'Unknown error');
    return { sent: false, error: 'Brevo network error' };
  }
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  const origin = getAppOrigin();
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0a0a0a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e4e4e7;">
          <tr>
            <td style="background:#0a0a0a;padding:24px 32px;color:#ffffff;">
              <div style="font-size:20px;font-weight:900;letter-spacing:0.18em;text-transform:uppercase;">FATSLY</div>
              <div style="font-size:11px;letter-spacing:0.14em;color:#a1a1aa;text-transform:uppercase;margin-top:4px;">Collection Zodiaque · Abidjan</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#fafafa;padding:20px 32px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;">
              FATSLY Studio · Cocody Riviera, Abidjan ·
              <a href="${escapeHtml(origin)}/suivi" style="color:#0a0a0a;font-weight:600;">Suivre ma commande</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOrderConfirmationEmail(order: Order): Promise<BrevoSendResult> {
  const origin = getAppOrigin();
  const trackUrl = `${origin}/suivi?code=${encodeURIComponent(order.trackingCode)}`;
  const itemsRows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #f4f4f5;font-size:14px;">
          <strong>${escapeHtml(item.nameFr)}</strong><br/>
          <span style="color:#71717a;font-size:12px;">Taille ${escapeHtml(item.size)} · ${escapeHtml(item.color)} × ${item.quantity}</span>
        </td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #f4f4f5;font-size:14px;font-weight:700;white-space:nowrap;">
          ${escapeHtml(formatFcfa(item.priceFcfa * item.quantity))}
        </td>
      </tr>`
    )
    .join('');

  const gpsLine = order.shippingAddress.coordinates
    ? `<div style="font-size:12px;color:#1f4fd8;margin-top:4px;">Point GPS vérifié : ${order.shippingAddress.coordinates.lat.toFixed(5)}, ${order.shippingAddress.coordinates.lng.toFixed(5)}</div>`
    : '';

  const html = wrapEmailLayout(
    `Confirmation commande ${order.id}`,
    `
    <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#1f4fd8;margin:0 0 8px 0;">Confirmation de commande</p>
    <h1 style="font-size:24px;font-weight:900;text-transform:uppercase;margin:0 0 16px 0;">Merci ${escapeHtml(order.customerName)}</h1>
    <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 20px 0;">
      Votre commande <strong>${escapeHtml(order.id)}</strong> a bien été enregistrée. Notre atelier à Abidjan prépare vos pièces.
    </p>

    <div style="background:#f7f7f7;border:1px solid #e4e4e7;padding:16px;margin-bottom:24px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#71717a;">Code de suivi officiel</div>
      <div style="font-size:20px;font-weight:900;font-family:monospace;margin-top:4px;">${escapeHtml(order.trackingCode)}</div>
      <div style="font-size:12px;color:#52525b;margin-top:6px;">Mode : ${escapeHtml(order.paymentProvider || order.paymentMethod)}</div>
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
      ${itemsRows}
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;font-size:14px;">
      <tr>
        <td style="padding:4px 0;color:#71717a;">Sous-total</td>
        <td align="right">${escapeHtml(formatFcfa(order.subtotalFcfa))}</td>
      </tr>
      ${
        order.discountFcfa > 0
          ? `<tr><td style="padding:4px 0;color:#e10600;">Remise ${escapeHtml(order.promoCode || '')}</td><td align="right" style="color:#e10600;">-${escapeHtml(formatFcfa(order.discountFcfa))}</td></tr>`
          : ''
      }
      <tr>
        <td style="padding:4px 0;color:#71717a;">Livraison</td>
        <td align="right">${order.shippingFcfa === 0 ? 'Offerte' : escapeHtml(formatFcfa(order.shippingFcfa))}</td>
      </tr>
      <tr>
        <td style="padding:10px 0 0 0;font-size:16px;font-weight:900;border-top:2px solid #0a0a0a;">Total</td>
        <td align="right" style="padding:10px 0 0 0;font-size:16px;font-weight:900;border-top:2px solid #0a0a0a;">${escapeHtml(formatFcfa(order.totalFcfa))}</td>
      </tr>
    </table>

    <div style="border-top:1px solid #e4e4e7;padding-top:16px;margin-bottom:24px;font-size:13px;color:#52525b;">
      <strong style="color:#0a0a0a;text-transform:uppercase;font-size:11px;letter-spacing:0.12em;">Adresse de livraison</strong><br/>
      ${escapeHtml(order.shippingAddress.street)}<br/>
      ${escapeHtml(order.shippingAddress.commune ? `${order.shippingAddress.commune}, ` : '')}${escapeHtml(order.shippingAddress.city)}, ${escapeHtml(order.shippingAddress.country)}
      ${gpsLine}
    </div>

    <a href="${escapeHtml(trackUrl)}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;padding:14px 24px;">
      Suivre ma commande en direct
    </a>
  `
  );

  return sendBrevoEmail({
    toEmail: order.customerEmail,
    toName: order.customerName,
    subject: `Confirmation FATSLY · Commande ${order.id} (${order.trackingCode})`,
    htmlContent: html,
  });
}

const STATUS_LABELS: Record<Order['status'], { label: string; color: string; note: string }> = {
  en_attente: {
    label: 'En attente de validation',
    color: '#71717a',
    note: 'Votre commande est enregistrée et attend confirmation.',
  },
  payee: {
    label: 'Payée · En préparation',
    color: '#1f4fd8',
    note: 'Le paiement est confirmé. Notre atelier prépare votre colis.',
  },
  expediee: {
    label: 'Expédiée · En cours de livraison',
    color: '#1f4fd8',
    note: 'Votre colis FATSLY est remis au livreur / transporteur.',
  },
  livree: {
    label: 'Livrée',
    color: '#15803d',
    note: 'Votre commande a été livrée. Vous pouvez maintenant laisser un avis vérifié sur vos pièces !',
  },
  annulee: {
    label: 'Annulée',
    color: '#e10600',
    note: 'Cette commande a été annulée. Contactez notre support si besoin.',
  },
};

export async function sendOrderStatusEmail(order: Order): Promise<BrevoSendResult> {
  const origin = getAppOrigin();
  const trackUrl = `${origin}/suivi?code=${encodeURIComponent(order.trackingCode)}`;
  const meta = STATUS_LABELS[order.status];

  const html = wrapEmailLayout(
    `Mise à jour commande ${order.id}`,
    `
    <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:${meta.color};margin:0 0 8px 0;">Mise à jour livraison</p>
    <h1 style="font-size:22px;font-weight:900;text-transform:uppercase;margin:0 0 12px 0;">${escapeHtml(meta.label)}</h1>
    <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 20px 0;">
      Bonjour ${escapeHtml(order.customerName)}, ${escapeHtml(meta.note)}
    </p>
    <div style="background:#f7f7f7;border:1px solid #e4e4e7;padding:16px;margin-bottom:24px;">
      <div style="font-size:12px;color:#71717a;">Commande <strong>${escapeHtml(order.id)}</strong> · Code suivi : <strong style="font-family:monospace;">${escapeHtml(order.trackingCode)}</strong></div>
      <div style="font-size:13px;font-weight:700;margin-top:6px;">Montant : ${escapeHtml(formatFcfa(order.totalFcfa))}</div>
    </div>
    <a href="${escapeHtml(trackUrl)}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;padding:14px 24px;">
      Consulter le suivi
    </a>
  `
  );

  return sendBrevoEmail({
    toEmail: order.customerEmail,
    toName: order.customerName,
    subject: `FATSLY · ${meta.label} (${order.trackingCode})`,
    htmlContent: html,
  });
}

export async function sendRestockAlertEmail(
  alert: RestockAlert,
  productSlug: string
): Promise<BrevoSendResult> {
  const origin = getAppOrigin();
  const productUrl = `${origin}/produit/${encodeURIComponent(productSlug)}`;

  const html = wrapEmailLayout(
    `${alert.productName} est disponible`,
    `
    <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#e10600;margin:0 0 8px 0;">Alerte Réassort Prioritaire</p>
    <h1 style="font-size:22px;font-weight:900;text-transform:uppercase;margin:0 0 12px 0;">${escapeHtml(alert.productName)} est de retour</h1>
    <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 24px 0;">
      La taille <strong>${escapeHtml(alert.size)}</strong> que vous attendiez est maintenant disponible en quantité limitée sur la boutique FATSLY.
    </p>
    <a href="${escapeHtml(productUrl)}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;padding:14px 24px;">
      Commander maintenant
    </a>
  `
  );

  return sendBrevoEmail({
    toEmail: alert.email,
    subject: `Réassort FATSLY : ${alert.productName} (Taille ${alert.size}) disponible`,
    htmlContent: html,
  });
}

export async function sendNewsletterWelcomeEmail(email: string): Promise<BrevoSendResult> {
  const origin = getAppOrigin();

  const html = wrapEmailLayout(
    'Bienvenue dans le Cercle FATSLY',
    `
    <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#e10600;margin:0 0 8px 0;">Cercle Privé FATSLY</p>
    <h1 style="font-size:22px;font-weight:900;text-transform:uppercase;margin:0 0 12px 0;">Vous êtes sur la liste prioritaire</h1>
    <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 20px 0;">
      Vous recevrez nos prochains drops Zodiaque en avant-première. Profitez de <strong>-10%</strong> sur votre prochaine commande avec le code :
    </p>
    <div style="background:#f7f7f7;border:1px solid #0a0a0a;padding:14px;text-align:center;font-family:monospace;font-size:18px;font-weight:900;letter-spacing:0.18em;margin-bottom:24px;">
      FATSLY10
    </div>
    <a href="${escapeHtml(origin)}/collection" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;padding:14px 24px;">
      Explorer la collection
    </a>
  `
  );

  return sendBrevoEmail({
    toEmail: email,
    subject: 'Bienvenue chez FATSLY · Accès prioritaire Drops (-10% : FATSLY10)',
    htmlContent: html,
  });
}

export type OtpPurpose = 'register' | 'reset_password' | 'verify_email' | 'checkout';

const OTP_PURPOSE_COPY: Record<
  OtpPurpose,
  { badge: string; title: string; subtitle: string; subject: string }
> = {
  register: {
    badge: 'Création de compte FATSLY',
    title: 'Confirmez votre adresse e-mail',
    subtitle:
      'Saisissez ce code à 6 chiffres pour finaliser votre inscription et accéder à votre profil membre FATSLY.',
    subject: 'Code OTP FATSLY · Confirmez votre inscription',
  },
  reset_password: {
    badge: 'Sécurité du compte',
    title: 'Réinitialisation de mot de passe',
    subtitle:
      'Utilisez ce code de vérification à 6 chiffres pour définir un nouveau mot de passe sur votre compte FATSLY.',
    subject: 'Code OTP FATSLY · Réinitialisation mot de passe',
  },
  verify_email: {
    badge: 'Vérification e-mail',
    title: 'Vérifiez votre e-mail membre',
    subtitle:
      'Confirmez votre adresse e-mail avec le code ci-dessous pour sécuriser votre profil et vos commandes.',
    subject: 'Code OTP FATSLY · Vérification de votre e-mail',
  },
  checkout: {
    badge: 'Sécurisation commande',
    title: 'Code de validation rapide',
    subtitle:
      'Confirmez votre identité avec ce code à 6 chiffres pour valider votre commande ou profil client.',
    subject: 'Code OTP FATSLY · Validation rapide',
  },
};

export async function sendOtpEmail(params: {
  toEmail: string;
  code: string;
  purpose: OtpPurpose;
  recipientName?: string;
}): Promise<BrevoSendResult> {
  const copy = OTP_PURPOSE_COPY[params.purpose];
  const greeting = params.recipientName
    ? `Bonjour ${escapeHtml(params.recipientName)},`
    : 'Bonjour,';

  const html = wrapEmailLayout(
    copy.subject,
    `
    <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#e10600;margin:0 0 8px 0;">${escapeHtml(copy.badge)}</p>
    <h1 style="font-size:22px;font-weight:900;text-transform:uppercase;margin:0 0 12px 0;">${escapeHtml(copy.title)}</h1>
    <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 20px 0;">
      ${greeting} ${escapeHtml(copy.subtitle)}
    </p>
    <div style="background:#0a0a0a;color:#ffffff;padding:20px;text-align:center;font-family:monospace;font-size:32px;font-weight:900;letter-spacing:0.28em;margin-bottom:20px;">
      ${escapeHtml(params.code)}
    </div>
    <p style="font-size:12px;color:#71717a;margin:0;">
      Ce code est valable pendant <strong>10 minutes</strong>. Ne le partagez avec personne.
    </p>
  `
  );

  return sendBrevoEmail({
    toEmail: params.toEmail,
    toName: params.recipientName,
    subject: `${copy.subject} (${params.code})`,
    htmlContent: html,
  });
}

export async function sendContactEmail(params: {
  name: string;
  email: string;
  message: string;
}): Promise<BrevoSendResult> {
  const supportEmail =
    process.env.CONTACT_EMAIL?.trim() ||
    process.env.BREVO_SENDER_EMAIL?.trim() ||
    'commandes@fatsly.ci';

  const html = wrapEmailLayout(
    `Nouveau message contact FATSLY — ${params.name}`,
    `
    <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#e10600;margin:0 0 8px 0;">Formulaire Contact Site</p>
    <h1 style="font-size:20px;font-weight:900;text-transform:uppercase;margin:0 0 16px 0;">Message de ${escapeHtml(params.name)}</h1>
    <p style="font-size:13px;color:#52525b;margin:0 0 16px 0;">
      <strong>E-mail :</strong> <a href="mailto:${escapeHtml(params.email)}" style="color:#0a0a0a;">${escapeHtml(params.email)}</a>
    </p>
    <div style="background:#f7f7f7;border:1px solid #e4e4e7;padding:16px;font-size:14px;line-height:1.6;white-space:pre-line;">
      ${escapeHtml(params.message)}
    </div>
  `
  );

  return sendBrevoEmail({
    toEmail: supportEmail,
    toName: 'FATSLY Studio Support',
    subject: `[FATSLY Contact] Message de ${params.name}`,
    htmlContent: html,
  });
}

