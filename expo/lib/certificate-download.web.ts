import { Asset } from 'expo-asset';
import { certificateHtml, type Certificate } from './certificate';

export async function downloadCertificate(c: Certificate): Promise<void> {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Allow pop-ups to save your certificate.');
  try {
    const asset = Asset.fromModule(require('../assets/logo.png'));
    const response = await fetch(asset.uri);
    if (!response.ok) throw new Error('Logo unavailable');
    const blob = await response.blob();
    const logo = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    win.document.open();
    win.document.write(certificateHtml(c, logo));
    win.document.close();
    await Promise.all(Array.from(win.document.images).map(img => img.decode()));
    win.focus();
    win.print();
  } catch { win.close(); throw new Error('We could not prepare the certificate. Please try again.'); }
}
