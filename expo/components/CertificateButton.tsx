import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './ui/Button';
import { Text } from './ui/Text';
import type { Certificate } from '@/lib/certificate';
import { downloadCertificate } from '@/lib/certificate-download';

export function CertificateButton({ certificate, showLevel = false }: { certificate: Certificate; showLevel?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    setBusy(true); setError(null);
    try { await downloadCertificate(certificate); }
    catch (e) { setError(e instanceof Error ? e.message : 'We could not create the certificate. Please try again.'); }
    finally { setBusy(false); }
  };
  return <View className="mt-item gap-stack">
    <Button disabled={busy} onPress={() => void download()}>{busy ? 'Preparing certificate…' : showLevel ? `Get E-Certificate · ${certificate.level_name}` : 'Get E-Certificate'}</Button>
    {error ? <Text accessibilityRole="alert" className="text-[15px] text-muted-foreground">{error}</Text> : null}
  </View>;
}
