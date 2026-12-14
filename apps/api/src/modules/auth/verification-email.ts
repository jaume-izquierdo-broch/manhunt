import type { Language } from '@manhunt/types';
import {
  CODE_TTL_SECONDS,
  type CodePurpose,
} from './verification-code.store.js';

export interface VerificationEmail {
  subject: string;
  text: string;
  /** The same as `text`, laid out like the app: dark, with the code big. */
  html: string;
}

interface Copy {
  subject: Record<CodePurpose, string>;
  intro: Record<CodePurpose, string>;
  expires: (minutes: number) => string;
  ignore: string;
}

/** The email with a code, in each language the app comes in. */
const COPY: Record<Language, Copy> = {
  en: {
    subject: {
      verify: 'Your Manhunt verification code',
      reset: 'Your Manhunt password reset code',
    },
    intro: {
      verify: 'Type this code in the app to verify your email:',
      reset: 'Type this code in the app to set a new password:',
    },
    expires: (m) => `It expires in ${m} minutes.`,
    ignore: "If you didn't ask for it, you can ignore this email.",
  },
  es: {
    subject: {
      verify: 'Tu código de verificación de Manhunt',
      reset: 'Tu código para restablecer la contraseña de Manhunt',
    },
    intro: {
      verify: 'Escribe este código en la app para verificar tu email:',
      reset: 'Escribe este código en la app para crear una contraseña nueva:',
    },
    expires: (m) => `Caduca en ${m} minutos.`,
    ignore: 'Si no lo has pedido tú, puedes ignorar este email.',
  },
  fr: {
    subject: {
      verify: 'Ton code de vérification Manhunt',
      reset: 'Ton code de réinitialisation du mot de passe Manhunt',
    },
    intro: {
      verify: "Saisis ce code dans l'app pour vérifier ton e-mail :",
      reset: "Saisis ce code dans l'app pour choisir un nouveau mot de passe :",
    },
    expires: (m) => `Il expire dans ${m} minutes.`,
    ignore: "Si tu ne l'as pas demandé, tu peux ignorer cet e-mail.",
  },
  de: {
    subject: {
      verify: 'Dein Manhunt-Bestätigungscode',
      reset: 'Dein Code zum Zurücksetzen deines Manhunt-Passworts',
    },
    intro: {
      verify: 'Gib diesen Code in der App ein, um deine E-Mail zu bestätigen:',
      reset:
        'Gib diesen Code in der App ein, um ein neues Passwort festzulegen:',
    },
    expires: (m) => `Er läuft in ${m} Minuten ab.`,
    ignore:
      'Falls du ihn nicht angefordert hast, kannst du diese E-Mail ignorieren.',
  },
  pt: {
    subject: {
      verify: 'Seu código de confirmação do Manhunt',
      reset: 'Seu código para redefinir a senha do Manhunt',
    },
    intro: {
      verify: 'Digite este código no app para confirmar seu e-mail:',
      reset: 'Digite este código no app para criar uma nova senha:',
    },
    expires: (m) => `Ele expira em ${m} minutos.`,
    ignore: 'Se não foi você que pediu, pode ignorar este e-mail.',
  },
  it: {
    subject: {
      verify: 'Il tuo codice di verifica Manhunt',
      reset: 'Il tuo codice per reimpostare la password di Manhunt',
    },
    intro: {
      verify: "Inserisci questo codice nell'app per verificare la tua email:",
      reset:
        "Inserisci questo codice nell'app per impostare una nuova password:",
    },
    expires: (m) => `Scade tra ${m} minuti.`,
    ignore: "Se non l'hai richiesto tu, puoi ignorare questa email.",
  },
};

/** The subject and body of the email that carries a code. */
export function verificationEmail(
  code: string,
  purpose: CodePurpose,
  language: Language,
): VerificationEmail {
  const copy = COPY[language];
  const expires = copy.expires(CODE_TTL_SECONDS / 60);
  return {
    subject: copy.subject[purpose],
    text: [copy.intro[purpose], '', code, '', expires, copy.ignore].join('\n'),
    html: html({
      language,
      subject: copy.subject[purpose],
      intro: copy.intro[purpose],
      code,
      expires,
      ignore: copy.ignore,
    }),
  };
}

/** The app's colors (apps/mobile/src/ui/theme.ts). */
const COLORS = {
  background: '#0B0C0F',
  surface: '#15171C',
  border: '#23262D',
  text: '#EFEBEC',
  textMuted: '#A59FA4',
  primary: '#E5383B',
};

/**
 * Tables and inline styles only: that's what every email client renders.
 * Everything is escaped, even our own copy, so a translation can't break it.
 */
function html(parts: {
  language: Language;
  subject: string;
  intro: string;
  code: string;
  expires: string;
  ignore: string;
}): string {
  const e = escapeHtml;
  const font =
    "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  return `<!DOCTYPE html>
<html lang="${e(parts.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${e(parts.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.background};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.background};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:${COLORS.surface};border:1px solid ${COLORS.border};border-radius:16px;">
<tr><td style="padding:32px 28px;${font};color:${COLORS.text};">
<p style="margin:0 0 24px;font-size:13px;font-weight:800;letter-spacing:3px;color:${COLORS.primary};">MANHUNT</p>
<p style="margin:0 0 20px;font-size:16px;line-height:24px;">${e(parts.intro)}</p>
<p style="margin:0 0 20px;padding:16px 0;text-align:center;background:${COLORS.background};border-radius:12px;font-family:Menlo,Consolas,monospace;font-size:36px;font-weight:700;letter-spacing:10px;color:${COLORS.text};">${e(parts.code)}</p>
<p style="margin:0 0 8px;font-size:14px;line-height:20px;color:${COLORS.textMuted};">${e(parts.expires)}</p>
<p style="margin:0;font-size:14px;line-height:20px;color:${COLORS.textMuted};">${e(parts.ignore)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
