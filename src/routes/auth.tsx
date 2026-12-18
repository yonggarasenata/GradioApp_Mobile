import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Brand } from "@/components/admin/brand";
import { Field } from "@/components/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdmin } from "@/hooks/use-admin";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Gradio Admin" },
      { name: "description", content: "Sign in to manage Gradio learning content." },
      { property: "og:title", content: "Sign in — Gradio Admin" },
      { property: "og:description", content: "Sign in to manage Gradio learning content." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const admin = useAdmin();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signIn" | "create">("signIn");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  if (admin.status === "admin" || admin.status === "notAdmin") return <Navigate to="/admin" />;

  const submit = async () => {
    setMessage(null);
    if (!email.trim() || !password) return setMessage({ tone: "error", text: "Enter your email and password." });
    if (mode === "create" && !name.trim()) return setMessage({ tone: "error", text: "Enter your full name." });
    if (mode === "create" && password.length < 8) return setMessage({ tone: "error", text: "Use a password of at least 8 characters." });
    setBusy(true);
    if (mode === "signIn") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) {
        return setMessage({
          tone: "error",
          text: /confirm/i.test(error.message) ? "Confirm your email first. Open the link we sent you, then sign in." : "That email and password do not match an account.",
        });
      }
      await navigate({ to: "/admin" });
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/admin` },
    });
    setBusy(false);
    if (error) {
      return setMessage({ tone: "error", text: /registered|exists/i.test(error.message) ? "This email already has an account. Sign in instead." : "We could not create the account. Try again." });
    }
    if (data.session) await navigate({ to: "/admin" });
    else {
      setMode("signIn");
      setMessage({ tone: "info", text: "Check your inbox and open the confirmation link, then sign in here." });
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="grid w-full max-w-sm gap-6">
        <Link to="/" className="w-fit">
          <Brand />
        </Link>
        <form
          noValidate
          className="grid gap-4 rounded-xl border bg-card p-6 shadow-card"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="grid gap-1">
            <h1 className="text-xl font-semibold tracking-tight">{mode === "signIn" ? "Sign in" : "Create an account"}</h1>
            <p className="text-sm text-muted-foreground">
              {mode === "signIn" ? "Only administrators can open the dashboard." : "Administrator access is given to approved email addresses only."}
            </p>
          </div>
          {mode === "create" ? (
            <Field id="auth-name" label="Full name">
              <Input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
          ) : null}
          <Field id="auth-email" label="Email">
            <Input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
          <Field id="auth-password" label="Password">
            <Input id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signIn" ? "current-password" : "new-password"} />
          </Field>
          {message ? (
            <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-sm text-destructive" : "text-sm text-primary"}>
              {message.text}
            </p>
          ) : null}
          <Button type="submit" disabled={busy}>
            {busy ? "Please wait" : mode === "signIn" ? "Sign in" : "Create account"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setMode(mode === "signIn" ? "create" : "signIn");
              setMessage(null);
            }}
          >
            {mode === "signIn" ? "Create an account" : "I already have an account"}
          </Button>
        </form>
      </div>
    </main>
  );
}
