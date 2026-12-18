import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type AdminState = { status: "loading" | "signedOut" | "notAdmin" | "admin"; email: string };

/** Who is signed in on this browser and whether they are an administrator. The database checks the role again on every change. */
export function useAdmin(): AdminState {
  const [state, setState] = useState<AdminState>({ status: "loading", email: "" });

  useEffect(() => {
    let active = true;
    const check = async (session: Session | null) => {
      if (!session) {
        if (active) setState({ status: "signedOut", email: "" });
        return;
      }
      const { data } = await supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" });
      if (active) setState({ status: data ? "admin" : "notAdmin", email: session.user.email ?? "" });
    };
    void supabase.auth.getSession().then(({ data }) => check(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Deferred: Supabase forbids awaiting its own client inside this callback.
      setTimeout(() => void check(session), 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}
