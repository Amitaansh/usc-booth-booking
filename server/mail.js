// Emails go out from the sending account (SMTP_USER). Replies always go to the official USC inbox.
export const USC = process.env.USC_EMAIL || 'eceusc@nus.edu.sg';
export const outbox = []; let tx;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
async function connect() { tx ||= (await import('nodemailer')).default.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port: +(process.env.SMTP_PORT || 465), secure: (process.env.SMTP_PORT || '465') === '465', connectionTimeout: 8000, auth: { user: process.env.SMTP_USER, pass: (process.env.SMTP_PASS || '').replace(/\s/g, '') } }); }
async function send(m) {
  if (!process.env.SMTP_USER) { if (process.env.VERCEL) throw Error('SMTP_USER is not set'); outbox.push(m); return; }
  await connect();
  await tx.sendMail({ from: { name: 'NUS ECE USC', address: process.env.SMTP_USER }, replyTo: USC, ...m });
}
let checked = { at: 0 };
export async function mailHealth(now) {
  if (!process.env.SMTP_USER) return 'SMTP_USER is missing'; if (!process.env.SMTP_PASS) return 'SMTP_PASS is missing'; if (now - checked.at < 60000) return checked.r;
  let r = 'ok'; try { await connect(); await tx.verify(); } catch (e) { r = e.code === 'EAUTH' ? 'The email account refused the password. Use an app password, not the normal one' : `Could not reach the email server (${e.code || 'error'})`; } checked = { at: now, r }; return r;
}
const page = inner => `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Helvetica,Arial,sans-serif;color:#0b1140"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%">${inner}<tr><td style="background:#05081f;color:#ffffff;padding:18px 24px;font-size:14px;line-height:1.5">NUS ECE Undergraduate Student Council<br><a href="mailto:${USC}" style="color:#ff8000">${USC}</a></td></tr></table></td></tr></table></body></html>`;
const title = (s, t) => `<tr><td style="padding:0 0 14px"><div style="font-family:'Times New Roman',Times,serif;font-style:italic;font-size:20px;color:#d7263d">${s}</div><div style="font-size:44px;line-height:1.05;font-weight:bold;letter-spacing:-2px;color:#ff8000">${t}</div></td></tr>`;

export const sendCode = (to, name, code) => send({ to, subject: `${code} is your booth selection code`, text: `Hi ${name || 'there'},\n\nYour code for the NUS ECE Internship & Career Fair 2027 booth selection is ${code}. It works for 10 minutes.\n\nIf you did not ask for this, you can ignore this email.\n\nNUS ECE USC`,
  html: page(title('Internship &amp; Career Fair 2027', 'Your code') + `<tr><td style="background:#fff2e8;border-left:7px solid #ff8000;padding:20px 24px;font-size:16px;line-height:1.5">Hi ${esc(name || 'there')}, enter this code to sign in. It works for 10 minutes.<div style="font-size:42px;font-weight:bold;letter-spacing:8px;margin:12px 0 4px">${code}</div></td></tr><tr><td style="padding:14px 0;font-size:14px;color:#555b7d">If you did not ask for this, you can ignore this email.</td></tr>`) });

export const sendBooking = ({ to, rep, company, booth, kind }) => { const rows = [['Company', company], ['Booth', `${booth}, ${kind}`], ['Booked by', rep], ['Fair day', 'Thursday 21 January 2027, 11AM to 5PM'], ['Where', 'EA Atrium and Foyer, NUS']];
  return send({ to, cc: USC, subject: `Booth ${booth} confirmed for ${company}, ICF 2027`, text: `Hi ${rep},\n\n${company} has booth ${booth} (${kind}) at the NUS ECE Internship & Career Fair 2027.\n\n${rows.map(r => r.join(': ')).join('\n')}\n\nIf anything needs to change, reply to this email and we will sort it out.\n\nSee you at the fair,\nNUS ECE USC`,
    html: page(title('Booth confirmed', esc(booth)) + `<tr><td style="border-top:2px solid #d7263d;padding:16px 0 12px;font-size:16px;line-height:1.5">Hi ${esc(rep)}, ${esc(company)} has booth ${esc(booth)} at the NUS ECE Internship &amp; Career Fair 2027.</td></tr>` + rows.map(([a, b]) => `<tr><td style="background:#fff2e8;border-left:7px solid #ff8000;padding:11px 16px;font-size:16px;line-height:1.35"><b style="color:#d7263d">${a}</b><br>${esc(b)}</td></tr><tr><td height="6" style="height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>`).join('') + `<tr><td style="padding:10px 0 20px;font-size:16px;line-height:1.5">If anything needs to change, reply to this email and we will sort it out.</td></tr>`) }); };
