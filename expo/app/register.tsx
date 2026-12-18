import { Link, Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccentButton, Chip, ErrorState, Icon, SkeletonBlock } from "@/components/gradio";
import { SegmentedControl } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { fetchSubjects, type Subject } from "@/lib/data";
import { readable, useThemeColors } from "@/lib/theme-layout";

type Grade = "10" | "11" | "12";

export default function Register() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { ready, session } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [grade, setGrade] = useState<Grade>("10");
  const [picked, setPicked] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const load = () => {
    setLoadFailed(false);
    fetchSubjects().then(setSubjects).catch(() => setLoadFailed(true));
  };
  useEffect(load, []);

  if (ready && session) return <Redirect href="/" />;

  const toggle = (id: string) =>
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length >= 3 ? list : [...list, id]));

  const submit = async () => {
    if (name.trim().length < 2) return setError("Enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Use a password with at least 8 characters.");
    if (picked.length !== 3) return setError("Choose exactly three subjects.");
    setBusy(true);
    setError(null);
    const { data, error: failure } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), grade: Number(grade), subject_ids: picked } },
    });
    setBusy(false);
    if (failure) {
      setError(/registered|exists/i.test(failure.message) ? "This email already has an account. Sign in instead." : "We could not create your account. Try again.");
      return;
    }
    if (!data.session) setSent(true);
  };

  if (sent) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Icon name="envelope" size={40} tone="primary" />
        <Text accessibilityRole="header" className="text-center text-[22px] font-bold text-foreground">
          Check your email
        </Text>
        <Text className="text-center text-[17px] text-muted-foreground">
          We sent a confirmation link to {email.trim()}. Open it, then sign in. Your profile and your three subjects are ready.
        </Text>
        <Link href="/sign-in" className="min-h-[44px] px-inset" style={{ lineHeight: 44 }}>
          <Text className="text-[17px] font-semibold text-primary">Go to sign in</Text>
        </Link>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 12 }]}
      >
        <Text accessibilityRole="header" className="text-[34px] font-bold text-foreground" style={{ letterSpacing: -0.6, lineHeight: 41 }}>
          Create your account
        </Text>
        <Text className="mb-stack text-[17px] text-muted-foreground">Tell us your grade and pick three subjects to start with.</Text>

        <View className="gap-inline">
          <Text className="text-[15px] font-semibold text-foreground">Full name</Text>
          <Input accessibilityLabel="Full name" value={name} onChangeText={setName} placeholder="Your full name" textContentType="name" autoComplete="name" autoCapitalize="words" />
        </View>
        <View className="gap-inline">
          <Text className="text-[15px] font-semibold text-foreground">Email</Text>
          <Input accessibilityLabel="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" autoComplete="email" />
        </View>
        <View className="gap-inline">
          <Text className="text-[15px] font-semibold text-foreground">Password</Text>
          <Input accessibilityLabel="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry textContentType="newPassword" autoComplete="new-password" />
        </View>

        <View className="gap-stack pt-stack">
          <Text className="text-[15px] font-semibold text-foreground">Current grade</Text>
          <SegmentedControl<Grade>
            options={[
              { label: "Grade 10", value: "10" },
              { label: "Grade 11", value: "11" },
              { label: "Grade 12", value: "12" },
            ]}
            value={grade}
            onChange={setGrade}
          />
        </View>

        <View className="gap-stack pt-stack">
          <View className="flex-row items-baseline justify-between">
            <Text className="text-[15px] font-semibold text-foreground">Three preferred subjects</Text>
            <Text className="text-[13px] text-muted-foreground">{picked.length} of 3 chosen</Text>
          </View>
          {loadFailed ? (
            <ErrorState message="We could not load the subjects." onRetry={load} />
          ) : subjects === null ? (
            <SkeletonBlock className="h-[96px]" />
          ) : subjects.length === 0 ? (
            <Text className="text-[15px] text-muted-foreground">No subjects are published yet. Ask your administrator to publish some.</Text>
          ) : (
            <View className="flex-row flex-wrap gap-stack">
              {subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={picked.includes(s.id)} onPress={() => toggle(s.id)} />
              ))}
            </View>
          )}
        </View>

        {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
        <View className="pt-stack">
          {busy ? (
            <View className="min-h-[52px] items-center justify-center rounded-control bg-accent">
              <ActivityIndicator color={c.accentForeground} />
            </View>
          ) : (
            <AccentButton label="Create account" onPress={() => void submit()} />
          )}
        </View>
        <View className="flex-row items-center justify-center gap-inline">
          <Text className="text-[15px] text-muted-foreground">Already have an account?</Text>
          <Link href="/sign-in" className="min-h-[44px] px-stack" style={{ lineHeight: 44 }}>
            <Text className="text-[15px] font-semibold text-primary">Sign in</Text>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
