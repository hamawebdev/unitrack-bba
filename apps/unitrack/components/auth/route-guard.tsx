"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { can, type Permission } from "@/lib/auth/permissions";

export function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/**
 * Wraps the authenticated app shell. Because static export has no middleware,
 * access control is enforced client-side:
 *  - no session         -> redirect to /login
 *  - mustChangePassword -> redirect to /change-password
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else if (user.mustChangePassword) {
      router.replace("/change-password");
    }
  }, [user, loading, router]);

  if (loading || !user || user.mustChangePassword) {
    return <FullScreenLoader />;
  }
  return <>{children}</>;
}

/**
 * Inline element-level gate. Renders `children` only when the current user
 * holds `permission`; otherwise renders `fallback` (nothing by default).
 */
export function PermissionGate({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { user } = useAuth();
  return can(user?.role, permission) ? <>{children}</> : <>{fallback}</>;
}
