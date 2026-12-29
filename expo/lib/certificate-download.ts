import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { certificateHtml, type Certificate } from './certificate';

const print: typeof import('expo-print') | null = requireOptionalNativeModule('ExpoPrint') ? require('expo-print') : null;
const sharing: typeof import('expo-sharing') | null = requireOptionalNativeModule('ExpoSharing') ? require('expo-sharing') : null;

export async function downloadCertificate(c: Certificate): Promise<void> {
  if (!print || !sharing) throw new Error('Install the latest Gradio app to download certificates.');
  if (!await sharing.isAvailableAsync()) throw new Error('Saving and sharing files is not available on this device.');
  const asset = Asset.fromModule(require('../assets/logo.png'));
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error('We could not load the certificate logo. Please try again.');
  const logo = 'data:image/png;base64,' + await new File(asset.localUri).base64();
  const pdf = await print.printToFileAsync({ html: certificateHtml(c, logo), width: 842, height: 595 });
  try {
    await sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save your Gradio certificate' });
  } finally { new File(pdf.uri).delete(); }
}
