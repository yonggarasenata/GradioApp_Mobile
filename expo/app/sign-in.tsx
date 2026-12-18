import { Link, Redirect } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccentButton, LevelTrail } from "@/components/gradio";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { readable, useThemeColors } from "@/lib/theme-layout";

export default function SignIn() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { ready, session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (ready && session) return <Redirect href="/" />;

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: failure } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (failure) {
      setError(
        /confirm/i.test(failure.message)
          ? "Confirm your email first: open the link we sent you, then sign in."
          : "That email and password do not match. Try again.",
      );
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { flexGrow: 1, paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}
      >
        <View className="bg-hero px-margin pb-group pt-pause" style={{ borderBottomLeftRadius: 28, borderBottomRightRadius: 28, marginTop: -insets.top, paddingTop: insets.top + 48 }}>
          <Text accessibilityRole="header" className="text-[34px] font-bold text-hero-foreground" style={{ letterSpacing: -0.6, lineHeight: 41 }}>
            Gradio
          </Text>
          <Text className="mb-group mt-inline text-[17px] text-hero-muted">Climb from Grade 10 to university, one level at a time.</Text>
          <LevelTrail current={2} onHero size={36} />
        </View>

        <View className="gap-item px-margin pt-group">
          <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
            Sign in
          </Text>
          <View className="gap-inline">
            <Text className="text-[15px] font-semibold text-foreground">Email</Text>
            <Input
              accessibilityLabel="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
            />
          </View>
          <View className="gap-inline">
            <Text className="text-[15px] font-semibold text-foreground">Password</Text>
            <Input
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Your password"
              secureTextEntry
              textContentType="password"
              autoComplete="current-password"
              onSubmitEditing={() => void submit()}
            />
          </View>
          {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
          {busy ? (
            <View className="min-h-[52px] items-center justify-center rounded-control bg-accent">
              <ActivityIndicator color={c.accentForeground} />
            </View>
          ) : (
            <AccentButton label="Sign in" onPress={() => void submit()} />
          )}
          <View className="flex-row items-center justify-center gap-inline pt-stack">
            <Text className="text-[15px] text-muted-foreground">New to Gradio?</Text>
            <Link href="/register" className="min-h-[44px] px-stack" style={{ lineHeight: 44 }}>
              <Text className="text-[15px] font-semibold text-primary">Create an account</Text>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
