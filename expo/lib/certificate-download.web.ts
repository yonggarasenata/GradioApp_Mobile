import { certificateHtml, type Certificate } from './certificate';
import { CERTIFICATE_LOGO } from './certificate-logo';

export async function downloadCertificate(c: Certificate): Promise<void> {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Allow pop-ups to save your certificate.');
  try {
    win.document.open();
    win.document.write(certificateHtml(c, CERTIFICATE_LOGO));
    win.document.close();
    await Promise.all(Array.from(win.document.images).map(img => img.decode()));
    win.focus();
    win.print();
  } catch { win.close(); throw new Error('We could not prepare the certificate. Please try again.'); }
}
