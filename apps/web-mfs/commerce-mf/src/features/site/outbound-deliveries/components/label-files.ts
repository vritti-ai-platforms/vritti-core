import { toast } from '@vritti/quantum-ui/Sonner';
import type { AxiosError } from 'axios';

const UNAVAILABLE = 'Labels Unavailable';
const FILE_KEPT_MS = 120_000;

// Shows a refused label call as the server worded it; the refusal arrives as a file because a file was asked for
export async function toastLabelRefusal(error: AxiosError): Promise<void> {
  const data = error.response?.data;
  const problem: unknown =
    data instanceof Blob
      ? await data
          .text()
          .then(JSON.parse)
          .catch(() => null)
      : data;
  if (typeof problem !== 'object' || problem === null) {
    toast.error(UNAVAILABLE);
    return;
  }
  toast.error('label' in problem && typeof problem.label === 'string' ? problem.label : UNAVAILABLE, {
    description: 'detail' in problem && typeof problem.detail === 'string' ? problem.detail : undefined,
  });
}

// Opens the print dialog on a label file, loaded into a frame that takes no room on the page
export function printLabelFile(file: Blob): void {
  const url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.className = 'fixed right-0 bottom-0 size-0 border-0';
  frame.src = url;
  frame.addEventListener(
    'load',
    () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    },
    { once: true },
  );
  document.body.append(frame);
  window.setTimeout(() => {
    frame.remove();
    URL.revokeObjectURL(url);
  }, FILE_KEPT_MS);
}

// Saves a label file under the given name
export function saveLabelFile(file: Blob, filename: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
