"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FullScreenLoader } from "@/components/auth/route-guard";
import { useAuth } from "@/lib/auth/auth-context";
import { getUserByEmail } from "@/lib/db/users";

const SEED_ADMIN_EMAIL = "admin@unitrack.local";

/** Entry point — routes to setup, login, dashboard or change-password. */
export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) {
      router.replace(user.mustChangePassword ? "/change-password" : "/dashboard");
      return;
    }
    getUserByEmail(SEED_ADMIN_EMAIL)
      .then((admin) => {
        router.replace(admin && !admin.hasPassword ? "/setup" : "/login");
      })
      .catch(() => router.replace("/login"));
  }, [user, loading, router]);

  return <FullScreenLoader />;
}
