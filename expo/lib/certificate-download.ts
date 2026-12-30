import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';
import { certificateHtml, type Certificate } from './certificate';
import { CERTIFICATE_LOGO } from './certificate-logo';

const print: typeof import('expo-print') | null = requireOptionalNativeModule('ExpoPrint') ? require('expo-print') : null;
const sharing: typeof import('expo-sharing') | null = requireOptionalNativeModule('ExpoSharing') ? require('expo-sharing') : null;

export async function downloadCertificate(c: Certificate): Promise<void> {
  if (!print || !sharing) throw new Error('Install the latest Gradio app to download certificates.');
  if (!await sharing.isAvailableAsync()) throw new Error('Saving and sharing files is not available on this device.');
  const pdf = await print.printToFileAsync({ html: certificateHtml(c, CERTIFICATE_LOGO), width: 842, height: 595 });
  try {
    await sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save your Gradio certificate' });
  } finally {
    // Clean-up is best effort: a leftover temp file must never fail the download.
    try { new File(pdf.uri).delete(); } catch {}
  }
}
