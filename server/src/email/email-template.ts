const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const SITE = 'https://www.calfit.co.in';
// calfit-site/email, served by Caddy on the API server (deploy/vps/Caddyfile), so the images do not depend on the website.
// Mail programs show neither SVG nor images inside the message.
const IMAGES = 'https://api.calfit.co.in/email';

// The colour and picture of the header. Each picture is a file of calfit-site/email with the same name.
const LOOKS = { due: '#FFBD59', paid: '#B5EBC3', friends: '#B7A0FB', welcome: '#A9CAFF', notice: '#FFE24A' } as const;

export interface Letter {
  look: keyof typeof LOOKS;
  from: string; // the small line above the title
  title: string;
  text?: string; // an empty line starts a new paragraph
  rows?: ReadonlyArray<readonly [string, string]>;
  people?: ReadonlyArray<{ name: string; did: string }>;
  note?: string;
  button?: { label: string; url: string }; // one call to action, under the text
  why?: string; // in place of the stop link, for someone without an account: why this email came
}

const INK = '#12121A';
const MUTE = '#66666F';
const FONT = "font-family:Urbanist,'Trebuchet MS',Arial,Helvetica,sans-serif";
const TABLE = 'border="0" cellpadding="0" cellspacing="0" role="presentation"';
const INITIALS = ['#FFBD59', '#FFA8F5', '#A9CAFF', '#B5EBC3', '#FFE24A'];

const paragraphs = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;${FONT};font-size:16px;line-height:25px;color:${INK};word-break:break-word">${escape(p).replaceAll('\n', '<br>')}</p>`)
    .join('');

const rowTable = (rows: NonNullable<Letter['rows']>) =>
  `<table ${TABLE} width="100%">${rows
    .map(([label, value], i) => {
      const cell = `${FONT};font-size:15px;line-height:22px;${i ? 'border-top:1px solid #E6E6EA;' : ''}`;
      return `<tr><td valign="top" style="${cell}color:${MUTE};padding:13px 12px 13px 0">${escape(label)}</td><td align="right" valign="top" style="${cell}color:${INK};font-weight:700;padding:13px 0;word-break:break-word">${escape(value)}</td></tr>`;
    })
    .join('')}</table>`;

const peopleTable = (people: NonNullable<Letter['people']>) =>
  `<table ${TABLE} width="100%">${people
    .map(({ name, did }, i) => {
      const initial = (Array.from(name.trim())[0] ?? '?').toUpperCase();
      return (
        `<tr><td width="56" style="padding:9px 0"><table ${TABLE}><tr><td width="44" height="44" align="center" bgcolor="${INITIALS[i % INITIALS.length]}" style="border-radius:22px;${FONT};font-size:17px;font-weight:800;color:${INK}">${escape(initial)}</td></tr></table></td>` +
        `<td style="${FONT};font-size:16px;line-height:22px;color:${INK};word-break:break-word"><b>${escape(name)}</b> ${escape(did)}</td></tr>`
      );
    })
    .join('')}</table>`;

// A table button: the one shape every mail program draws.
const buttonCell = ({ label, url }: NonNullable<Letter['button']>) =>
  `<table ${TABLE} style="margin:6px 0 4px"><tr><td bgcolor="${INK}" style="border-radius:99px"><a href="${escape(url)}" style="display:inline-block;padding:14px 26px;${FONT};font-size:16px;font-weight:800;color:#FFFFFF;text-decoration:none">${escape(label)}</a></td></tr></table>`;

const noteBox = (note: string) =>
  `<table ${TABLE} width="100%" style="margin-top:12px"><tr><td bgcolor="#F5F5F3" style="border-radius:16px;padding:14px 16px;${FONT};font-size:14px;line-height:21px;color:${MUTE};word-break:break-word">${escape(note)}</td></tr></table>`;

// Tables and inline styles, because that is what Gmail and Outlook understand. The style block only makes the header
// smaller on phones. Names, titles and texts come from people, so everything is escaped.
export function emailHtml(letter: Letter, stopUrl: string | null): string {
  const { look, from, title } = letter;
  const size = look === 'paid' ? 48 : title.length > 45 ? 26 : 34;
  const link = `style="color:${MUTE}"`;
  const stop = stopUrl ? `<a href="${escape(stopUrl)}" ${link}>Stop these emails</a>` : letter.why ? escape(letter.why) : 'You can stop these emails in the app, under Notifications.';
  const body =
    (letter.text ? paragraphs(letter.text) : '') +
    (letter.rows ? rowTable(letter.rows) : '') +
    (letter.people ? peopleTable(letter.people) : '') +
    (letter.button ? buttonCell(letter.button) : '') +
    (letter.note ? noteBox(letter.note) : '');
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">' +
    `<title>${escape(title)}</title><style>@media (max-width:480px){.title{font-size:${size === 48 ? 32 : 26}px!important;line-height:${size === 48 ? 36 : 30}px!important}.art{width:108px!important;height:113px!important}.art-cell{width:112px!important}}</style></head>` +
    '<body style="margin:0;padding:0;background:#F5F5F3">' +
    // What the inbox shows after the subject.
    `<div style="display:none;max-height:0;overflow:hidden">${escape(preview(letter))}</div>` +
    `<table ${TABLE} width="100%" bgcolor="#F5F5F3"><tr><td align="center" style="padding:28px 14px 30px"><table ${TABLE} width="100%" style="max-width:560px">` +
    `<tr><td style="padding:0 6px 18px"><img src="${IMAGES}/logo.png" width="132" height="44" alt="calfit" style="display:block;border:0;${FONT};font-size:24px;font-weight:800;color:${INK}"></td></tr>` +
    `<tr><td bgcolor="${LOOKS[look]}" style="border-radius:32px 32px 0 0"><table ${TABLE} width="100%"><tr><td valign="middle" style="padding:26px 0 26px 26px">` +
    `<p style="margin:0 0 8px;${FONT};font-size:15px;line-height:20px;font-weight:700;color:${INK};word-break:break-word">${escape(from)}</p>` +
    `<h1 class="title" style="margin:0;${FONT};font-size:${size}px;line-height:${size + 4}px;font-weight:800;letter-spacing:-1px;color:${INK};word-break:break-word">${escape(title)}</h1></td>` +
    `<td class="art-cell" width="150" align="right" valign="bottom" style="padding:8px 8px 4px 0"><img class="art" src="${IMAGES}/${look}.png" width="142" height="148" alt="" style="display:block;border:0"></td></tr></table></td></tr>` +
    `<tr><td bgcolor="#FFFFFF" style="border-radius:0 0 32px 32px;padding:24px 26px 26px">${body}</td></tr>` +
    `<tr><td style="padding:20px 8px 0;${FONT};font-size:13px;line-height:20px;color:${MUTE}">Open the CALFIT app to see more.<br>${stop} &nbsp;&middot;&nbsp; <a href="${SITE}" ${link}>CALFIT by Callora</a></td></tr>` +
    '</table></td></tr></table></body></html>'
  );
}

const sections = ({ text, rows, people, button, note }: Letter): string[] =>
  [text, rows?.map(([label, value]) => `${label}: ${value}`).join('\n'), people?.map(({ name, did }) => `${name} ${did}`).join('\n'), button && `${button.label}: ${button.url}`, note].filter((s): s is string => !!s);

const preview = (letter: Letter) => sections(letter).join(' ').replace(/\s+/g, ' ').slice(0, 140);

export const emailText = (letter: Letter, stopUrl: string | null): string =>
  `${letter.from}\n${letter.title}\n\n${sections(letter).join('\n\n')}\n\nOpen the CALFIT app to see more.\n\n--\nCALFIT by Callora, ${SITE}\n${stopUrl ? `Stop these emails: ${stopUrl}` : (letter.why ?? 'You can stop these emails in the app, under Notifications.')}`;

export const stopPage = (title: string, text: string, button?: string): string =>
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>CALFIT emails</title></head>' +
  '<body style="margin:0;background:#F5F5F3;font-family:Arial,Helvetica,sans-serif;color:#12121A"><main style="max-width:420px;margin:15vh auto 0;padding:24px;background:#fff;border-radius:20px">' +
  `<h1 style="font-size:22px;margin:0 0 12px">${escape(title)}</h1><p style="line-height:24px;margin:0 0 20px">${escape(text)}</p>` +
  (button ? `<form method="post"><button style="font:bold 16px Arial;padding:14px 24px;border:0;border-radius:99px;background:#12121A;color:#fff">${escape(button)}</button></form>` : '') +
  '</main></body></html>';
