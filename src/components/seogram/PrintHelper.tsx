'use client';

import { useEffect } from 'react';

/**
 * The report print action uses the browser's print dialog. Closed <details>
 * elements would otherwise print without their explanations, so open every
 * disclosure before printing and restore the previous state afterwards.
 */
export function PrintHelper() {
  useEffect(() => {
    const opened: HTMLDetailsElement[] = [];

    const beforePrint = () => {
      opened.length = 0;
      document.querySelectorAll<HTMLDetailsElement>('details').forEach((element) => {
        if (!element.open) {
          element.open = true;
          opened.push(element);
        }
      });
    };

    const afterPrint = () => {
      opened.forEach((element) => {
        element.open = false;
      });
      opened.length = 0;
    };

    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, []);

  return null;
}
