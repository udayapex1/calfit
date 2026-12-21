const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const SITE = 'https://calfit.callora.co.in';

// Every text comes from people, so everything is escaped. Lines stay lines.
export function emailHtml(title: string, text: string, stopUrl: string | null): string {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px">${escape(p).replaceAll('\n', '<br>')}</p>`)
    .join('');
  const stop = stopUrl ? `<a href="${escape(stopUrl)}" style="color:#66666F">Stop these emails</a>` : 'You can stop these emails in the app, under Notifications.';
  return (
    '<!doctype html><html lang="en"><body style="margin:0;background:#F5F5F3;font-family:Arial,Helvetica,sans-serif;color:#12121A">' +
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">' +
    '<div style="font-size:20px;font-weight:800;margin-bottom:16px">CALFIT</div>' +
    `<div style="background:#fff;border-radius:20px;padding:24px"><h1 style="margin:0 0 16px;font-size:21px;line-height:27px">${escape(title)}</h1>${paragraphs}` +
    '<p style="margin:0;font-size:14px;line-height:20px;color:#66666F">Open the CALFIT app to see more.</p></div>' +
    `<p style="font-size:12px;line-height:18px;color:#66666F">${stop}<br><a href="${SITE}" style="color:#66666F">CALFIT by Callora</a></p></div></body></html>`
  );
}

export const emailText = (text: string, stopUrl: string | null): string =>
  `${text}\n\nOpen the CALFIT app to see more.\n\n--\nCALFIT by Callora, ${SITE}\n${stopUrl ? `Stop these emails: ${stopUrl}` : 'You can stop these emails in the app, under Notifications.'}`;

export const stopPage = (title: string, text: string, button?: string): string =>
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>CALFIT emails</title></head>' +
  '<body style="margin:0;background:#F5F5F3;font-family:Arial,Helvetica,sans-serif;color:#12121A"><main style="max-width:420px;margin:15vh auto 0;padding:24px;background:#fff;border-radius:20px">' +
  `<h1 style="font-size:22px;margin:0 0 12px">${escape(title)}</h1><p style="line-height:24px;margin:0 0 20px">${escape(text)}</p>` +
  (button ? `<form method="post"><button style="font:bold 16px Arial;padding:14px 24px;border:0;border-radius:99px;background:#12121A;color:#fff">${escape(button)}</button></form>` : '') +
  '</main></body></html>';
