import type { Language } from '@manhunt/types';
import {
  CODE_TTL_SECONDS,
  type CodePurpose,
} from './verification-code.store.js';

export interface VerificationEmail {
  subject: string;
  text: string;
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
  return {
    subject: copy.subject[purpose],
    text: [
      copy.intro[purpose],
      '',
      code,
      '',
      copy.expires(CODE_TTL_SECONDS / 60),
      copy.ignore,
    ].join('\n'),
  };
}
