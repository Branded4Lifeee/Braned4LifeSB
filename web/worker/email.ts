// Sends the 6-digit sign-in codes for optional accounts, through Resend
// (resend.com). The key is the Worker secret EMAIL_API_KEY; without it, email
// sign-in says it is not ready and everything else works as before.

export interface MailEnv {
  EMAIL_API_KEY?: string;
  /** Sender, by default "Branded 4 Life <no-reply@branded4life.net>". */
  EMAIL_FROM?: string;
}

const TEXTS: Record<string, { subject: string; intro: string; ignore: string }> = {
  en: {
    subject: 'Your Branded 4 Life code: {code}',
    intro: 'Type this code to sign in to Branded 4 Life. It works for 10 minutes.',
    ignore: 'If you did not ask for it, you can ignore this email. Nobody can sign in without the code.',
  },
  es: {
    subject: 'Tu código de Branded 4 Life: {code}',
    intro: 'Escribe este código para iniciar sesión en Branded 4 Life. Sirve durante 10 minutos.',
    ignore: 'Si no lo pediste, puedes ignorar este correo. Nadie puede iniciar sesión sin el código.',
  },
  de: {
    subject: 'Dein Branded 4 Life Code: {code}',
    intro: 'Gib diesen Code ein, um dich bei Branded 4 Life anzumelden. Er gilt 10 Minuten.',
    ignore: 'Wenn du ihn nicht angefordert hast, kannst du diese E-Mail ignorieren. Ohne den Code kann sich niemand anmelden.',
  },
  fr: {
    subject: 'Votre code Branded 4 Life : {code}',
    intro: 'Saisissez ce code pour vous connecter à Branded 4 Life. Il est valable 10 minutes.',
    ignore: "Si vous ne l'avez pas demandé, ignorez cet e-mail. Personne ne peut se connecter sans le code.",
  },
  it: {
    subject: 'Il tuo codice Branded 4 Life: {code}',
    intro: 'Scrivi questo codice per accedere a Branded 4 Life. Vale 10 minuti.',
    ignore: "Se non l'hai chiesto, puoi ignorare questa email. Nessuno può accedere senza il codice.",
  },
  vi: {
    subject: 'Mã Branded 4 Life của bạn: {code}',
    intro: 'Nhập mã này để đăng nhập Branded 4 Life. Mã có hiệu lực trong 10 phút.',
    ignore: 'Nếu bạn không yêu cầu, hãy bỏ qua email này. Không ai đăng nhập được nếu không có mã.',
  },
};

export const mailReady = (env: MailEnv) => !!env.EMAIL_API_KEY;

/** The email that carries [code], in the reader's language where there is one. */
export function codeEmail(code: string, lang: unknown) {
  const t = TEXTS[typeof lang === 'string' ? lang.slice(0, 2) : 'en'] ?? TEXTS.en;
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  const subject = t.subject.replace('{code}', code);
  const text = `${t.intro}\n\n${spaced}\n\n${t.ignore}\n\nBranded 4 Life\nhttps://branded4life.net/StudyBible/\n`;
  const html =
    `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;color:#1b1712">` +
    `<p style="font-size:16px">${t.intro}</p>` +
    `<p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:24px 0">${spaced}</p>` +
    `<p style="font-size:14px;color:#5b5145">${t.ignore}</p>` +
    `<p style="font-size:14px;color:#5b5145">Branded 4 Life · <a href="https://branded4life.net/StudyBible/">branded4life.net</a></p></div>`;
  return { subject, text, html };
}

/** Sends a sign-in code; true when the service took it. */
export async function sendCode(env: MailEnv, to: string, code: string, lang: unknown): Promise<boolean> {
  if (!env.EMAIL_API_KEY) return false;
  const mail = codeEmail(code, lang);
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.EMAIL_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM || 'Branded 4 Life <no-reply@branded4life.net>', to: [to], ...mail }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
