'use client';

/*
 * Draws the receipt the server lays out (see receipt-view.ts in the backend). The same HTML is used
 * on screen, in the settings sample and on paper, and the bot's PDF follows the same blocks.
 */
import toast from 'react-hot-toast';
import { receiptApi, type ReceiptView } from '@/services/receiptApi';

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function receiptHtml(view: ReceiptView) {
  const fs = view.fontSize;
  const body = view.blocks
    .map((b) => {
      switch (b.t) {
        case 'logo':
          return `<img class="logo" alt="" src="${esc(b.src)}">`;
        case 'rule':
          return `<div class="${b.heavy ? 'heavy' : 'rule'}"></div>`;
        case 'row':
        case 'total':
          return `<div class="row ${b.t}"><span class="l">${esc(b.l)}</span><span class="r">${esc(b.r)}</span></div>`;
        default:
          return `<div class="${b.t}">${esc(b.text)}</div>`;
      }
    })
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Chek ${esc(view.number)}</title><style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Courier New', Courier, monospace; display: flex; justify-content: center; padding: 16px 10px; color: #111; }
.paper { width: ${view.width}px; background: #fff; box-shadow: 0 10px 30px -8px rgba(0,0,0,.25); padding: 20px 16px 16px; font-size: ${fs - 1}px; line-height: 1.35; text-align: center; overflow-wrap: anywhere; white-space: pre-line; }
.logo { display: block; max-height: 44px; max-width: 100px; margin: 0 auto 6px; object-fit: contain; }
.initial { font-size: ${fs + 5}px; font-weight: 900; color: #b45309; }
.title { font-size: ${fs + 4}px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; }
.sub { font-size: ${fs - 2}px; color: #666; }
.heading { font-size: ${fs}px; font-weight: 700; margin: 2px 0; }
.stamp { font-size: ${fs + 4}px; font-weight: 900; color: #b91c1c; border: 2px solid #b91c1c; padding: 3px; margin-bottom: 4px; }
.thanks { font-size: ${fs + 1}px; font-weight: 700; margin: 2px 0 4px; }
.note { font-size: ${fs - 2}px; color: #555; font-style: italic; }
.text { font-size: ${fs - 2}px; color: #555; margin-top: 3px; }
.rule { border-top: 1px dashed #999; margin: 8px 0; }
.heavy { border-top: 2px dashed #333; margin: 10px 0; }
.row { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; text-align: left; }
.row .l { color: #555; }
.row .r { font-weight: 700; text-align: right; }
.row.total { font-size: ${fs + 3}px; font-weight: 900; }
.row.total .l { font-weight: 900; color: inherit; }
@media print { @page { margin: 6mm; } body { padding: 0; } .paper { box-shadow: none; } }
</style></head><body><div class="paper">${body}</div></body></html>`;
}

/** Sends one receipt to the browser's print dialog. */
export function printReceipt(view: ReceiptView) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:700px;height:900px;border:0';
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return frame.remove();
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
    // Some browsers never fire afterprint inside a frame.
    setTimeout(() => frame.remove(), 60_000);
  };
  frame.srcdoc = receiptHtml(view);
  document.body.appendChild(frame);
}

/**
 * After money is taken: records each payment's receipt (and sends it to the till printer, if one is
 * set up), then prints them together as one.
 */
export async function printPayments(ids: Array<number | string | null | undefined>) {
  const list = ids.map(Number).filter((n) => n > 0);
  if (!list.length) return;
  try {
    for (const id of list) await receiptApi.print({ payment_id: id }).catch(() => undefined);
    printReceipt(await receiptApi.view(list));
  } catch {
    toast.error('Chekni chiqarib bo‘lmadi. Uni «Cheklar tarixi»dan ochishingiz mumkin.');
  }
}
