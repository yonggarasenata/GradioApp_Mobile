import { createFileRoute, Link, Navigate, Outlet } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Brand } from "@/components/admin/brand";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdmin } from "@/hooks/use-admin";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Dashboard — Gradio Admin" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

// The session lives in this browser, so the gate renders here; the database refuses every change from a non-administrator.
function AdminLayout() {
  const admin = useAdmin();

  if (admin.status === "signedOut") return <Navigate to="/auth" />;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/admin">
            <Brand />
          </Link>
          {admin.status === "loading" ? null : (
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden truncate text-sm text-muted-foreground sm:block">{admin.email}</span>
              <Button variant="outline" size="sm" onClick={() => void supabase.auth.signOut()}>
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {admin.status === "loading" ? (
          <div className="grid gap-4" aria-busy="true">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : admin.status === "notAdmin" ? (
          <section className="mx-auto grid max-w-md gap-3 rounded-xl border bg-card p-6 text-center shadow-card">
            <h1 className="text-xl font-semibold tracking-tight">This account is not an administrator</h1>
            <p className="text-sm text-muted-foreground">
              You are signed in as {admin.email}. Only administrators can manage Gradio content. Sign out and use an administrator account.
            </p>
          </section>
        ) : (
          <Outlet />
        )}
      </main>
    </div>
  );
}
