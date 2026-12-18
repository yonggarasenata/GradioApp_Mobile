import { router } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { Icon, Row, SectionTitle, Surface, useTabPadding } from "@/components/gradio";
import { SegmentedControl, Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type ThemeChoice } from "@/lib/auth";
import { enrolledSubjects, useOverview } from "@/lib/data";
import { readable } from "@/lib/layout";
import { levelName } from "@/lib/progress";

type Grade = "10" | "11" | "12";

export default function ProfileScreen() {
  const { session, profile, theme, setTheme, updateProfile, signOut } = useAuth();
  const { data } = useOverview();
  const pad = useTabPadding();
  const toast = useToast();
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = useMemo(() => (data ? enrolledSubjects(data) : []), [data]);

  const save = async (patch: Parameters<typeof updateProfile>[0], done: string) => {
    const failure = await updateProfile(patch);
    toast.show({ message: failure ?? done });
    return !failure;
  };

  const saveName = async () => {
    if (name.trim().length < 2) return;
    if (await save({ full_name: name.trim() }, "Name updated")) setEditingName(false);
  };

  const savePassword = async () => {
    setPasswordError(null);
    if (!currentPassword) return setPasswordError("Enter your current password.");
    if (newPassword.length < 8) return setPasswordError("Use a new password with at least 8 characters.");
    setBusy(true);
    const email = session?.user.email ?? "";
    const check = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (check.error) {
      setBusy(false);
      return setPasswordError("Your current password is not correct.");
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword, current_password: currentPassword } as { password: string });
    setBusy(false);
    if (error) return setPasswordError("We could not change your password. Try again.");
    setChangingPassword(false);
    setCurrentPassword("");
    setNewPassword("");
    toast.show({ message: "Password changed" });
  };

  const initials = (profile?.full_name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, pad, { paddingHorizontal: 20 }]}
      >
        <Text accessibilityRole="header" className="text-[34px] font-bold text-foreground" style={{ letterSpacing: -0.6, lineHeight: 41 }}>
          Profile
        </Text>

        <View className="mt-inset flex-row items-center gap-inset">
          <View className="h-[64px] w-[64px] items-center justify-center rounded-full bg-hero">
            <Text className="text-[22px] font-bold text-hero-foreground">{initials || "G"}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-[22px] font-bold text-foreground">{profile?.full_name || "Student"}</Text>
            <Text className="text-[15px] text-muted-foreground">{session?.user.email}</Text>
          </View>
        </View>

        <View className="mt-group">
          <SectionTitle title="Personal information" />
          <Surface className="px-inset">
            {editingName ? (
              <View className="gap-stack py-item">
                <Text className="text-[15px] font-semibold text-foreground">Full name</Text>
                <Input accessibilityLabel="Full name" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />
                <View className="flex-row gap-stack">
                  <Button className="flex-1" onPress={() => void saveName()}>
                    Save name
                  </Button>
                  <Button className="flex-1" variant="tinted" onPress={() => setEditingName(false)}>
                    Cancel
                  </Button>
                </View>
              </View>
            ) : (
              <Row
                label="Edit name"
                onPress={() => {
                  setName(profile?.full_name ?? "");
                  setEditingName(true);
                }}
              >
                <View className="flex-1">
                  <Text className="text-[13px] text-muted-foreground">Full name</Text>
                  <Text className="text-[17px] text-foreground">{profile?.full_name || "Add your name"}</Text>
                </View>
                <Text className="text-[15px] font-semibold text-primary">Edit</Text>
              </Row>
            )}
            <View className="gap-stack py-item">
              <Text className="text-[13px] text-muted-foreground">Current grade</Text>
              <SegmentedControl<Grade>
                options={[
                  { label: "Grade 10", value: "10" },
                  { label: "Grade 11", value: "11" },
                  { label: "Grade 12", value: "12" },
                ]}
                value={String(profile?.grade ?? 10) as Grade}
                onChange={(g) => void save({ grade: Number(g) }, `Grade set to ${g}`)}
              />
            </View>
          </Surface>
        </View>

        <View className="mt-group">
          <SectionTitle title="Enrolled subjects" action={{ label: "Add", onPress: () => router.push("/courses") }} />
          <Surface className="px-inset">
            {mine.length === 0 ? (
              <Text className="py-inset text-[15px] text-muted-foreground">You are not enrolled in a subject yet.</Text>
            ) : (
              mine.map((m, i) => (
                <Row key={m.subject.id} last={i === mine.length - 1} label={`Open ${m.subject.name}`} onPress={() => router.push({ pathname: "/subject/[id]", params: { id: m.subject.id } })}>
                  <View className="flex-1">
                    <Text className="text-[17px] text-foreground">{m.subject.name}</Text>
                    <Text className="text-[13px] text-muted-foreground">
                      {levelName(m.enrollment.current_level_no)} · {m.enrollment.points} points
                    </Text>
                  </View>
                  <Icon name="chevron.right" size={16} tone="mutedForeground" />
                </Row>
              ))
            )}
          </Surface>
        </View>

        <View className="mt-group">
          <SectionTitle title="Appearance" />
          <SegmentedControl<ThemeChoice>
            options={[
              { label: "System", value: "system" },
              { label: "Light", value: "light" },
              { label: "Dark", value: "dark" },
            ]}
            value={theme}
            onChange={setTheme}
          />
        </View>

        <View className="mt-group">
          <SectionTitle title="Notifications" />
          <Surface className="gap-stack px-inset py-item">
            <Toggle
              label="Study reminders"
              detail="A nudge when you have not studied today"
              value={profile?.notify_reminders ?? true}
              onChange={(v) => void save({ notify_reminders: v }, v ? "Study reminders on" : "Study reminders off")}
            />
            <View className="h-hairline bg-border" />
            <Toggle
              label="Achievements"
              detail="Points, unlocked levels and bonus modules"
              value={profile?.notify_achievements ?? true}
              onChange={(v) => void save({ notify_achievements: v }, v ? "Achievement alerts on" : "Achievement alerts off")}
            />
          </Surface>
        </View>

        <View className="mt-group">
          <SectionTitle title="Security" />
          <Surface className="px-inset">
            {changingPassword ? (
              <View className="gap-stack py-item">
                <Text className="text-[15px] font-semibold text-foreground">Current password</Text>
                <Input accessibilityLabel="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry textContentType="password" />
                <Text className="text-[15px] font-semibold text-foreground">New password</Text>
                <Input accessibilityLabel="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry textContentType="newPassword" placeholder="At least 8 characters" />
                {passwordError ? <Text className="text-[15px] text-destructive">{passwordError}</Text> : null}
                <View className="flex-row gap-stack">
                  <Button className="flex-1" disabled={busy} onPress={() => void savePassword()}>
                    {busy ? "Saving" : "Save password"}
                  </Button>
                  <Button className="flex-1" variant="tinted" onPress={() => setChangingPassword(false)}>
                    Cancel
                  </Button>
                </View>
              </View>
            ) : (
              <Row last label="Change password" onPress={() => setChangingPassword(true)}>
                <Icon name="key" size={20} tone="mutedForeground" />
                <Text className="flex-1 text-[17px] text-foreground">Change password</Text>
                <Icon name="chevron.right" size={16} tone="mutedForeground" />
              </Row>
            )}
          </Surface>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut()}
          className="mt-group min-h-[52px] flex-row items-center justify-center gap-stack rounded-control bg-destructive/10 active:opacity-80"
        >
          <Icon name="rectangle.portrait.and.arrow.right" size={20} tone="destructive" />
          <Text className="text-[17px] font-semibold text-destructive">Log out</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
