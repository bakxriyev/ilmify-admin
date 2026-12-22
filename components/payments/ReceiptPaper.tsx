'use client';

import { useState } from 'react';
import { receiptHtml } from '@/lib/printReceipt';
import type { ReceiptView } from '@/services/receiptApi';

/** A receipt on screen: the very document that goes to the printer, sized to its content. */
export function ReceiptPaper({ view, zoom = 1 }: { view: ReceiptView; zoom?: number }) {
  const [height, setHeight] = useState(520);
  const width = view.width + 28;
  return (
    <div className="mx-auto shrink-0" style={{ width: width * zoom, height: height * zoom }}>
      <iframe
        title={`Chek ${view.number}`}
        srcDoc={receiptHtml(view)}
        // Same origin only, to measure the content; scripts stay off.
        sandbox="allow-same-origin"
        onLoad={(e) => setHeight(e.currentTarget.contentDocument?.body.scrollHeight || 520)}
        style={{ width, height, border: 0, transform: `scale(${zoom})`, transformOrigin: 'top left' }}
      />
    </div>
  );
}
