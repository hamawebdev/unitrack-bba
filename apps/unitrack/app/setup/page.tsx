"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth/auth-context";
import { hashPassword } from "@/lib/auth/crypto";
import { getUserByEmail, setPassword } from "@/lib/db/users";

const SEED_ADMIN_EMAIL = "admin@unitrack.local";

const setupSchema = z
  .object({
    email: z.string().min(1, "Email is required").email("Enter a valid email"),
    password: z.string().min(8, "Use at least 8 characters"),
    confirm: z.string().min(1, "Confirm the password"),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

type SetupValues = z.infer<typeof setupSchema>;

/**
 * One-time password setup for an account whose password is not yet set —
 * the seeded administrator on first launch, or a new staff member's first
 * login. Once a password exists, this screen routes back to the login page.
 */
export default function SetupPage() {
  const router = useRouter();
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SetupValues>({ resolver: zodResolver(setupSchema) });

  // Prefill the email: from the login redirect, or the seeded admin.
  useEffect(() => {
    const fromLogin = sessionStorage.getItem("unitrack.setup.email");
    if (fromLogin) {
      setValue("email", fromLogin);
      sessionStorage.removeItem("unitrack.setup.email");
      return;
    }
    getUserByEmail(SEED_ADMIN_EMAIL)
      .then((admin) => {
        if (admin && !admin.hasPassword) setValue("email", SEED_ADMIN_EMAIL);
      })
      .catch(() => {});
  }, [setValue]);

  const onSubmit = async (values: SetupValues) => {
    try {
      const account = await getUserByEmail(values.email);
      if (!account) {
        toast.error("No account exists for that email.");
        return;
      }
      if (!account.isActive) {
        toast.error("This account has been deactivated.");
        return;
      }
      if (account.hasPassword) {
        toast.error("This account already has a password. Please sign in.");
        router.push("/login");
        return;
      }

      const hash = await hashPassword(values.password);
      await setPassword(account.id, hash, false);

      const result = await login(values.email, values.password);
      if (result.ok) {
        toast.success("Account ready. Welcome to UniTrack.");
        router.replace("/dashboard");
      } else {
        router.replace("/login");
      }
    } catch {
      toast.error("Unable to reach the database. Is the app running in UniTrack?");
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="size-6" />
          </div>
          <CardTitle className="text-xl">Set your password</CardTitle>
          <CardDescription>
            This account does not have a password yet. Create one to continue.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">New password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm">Confirm password</Label>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                {...register("confirm")}
              />
              {errors.confirm && (
                <p className="text-xs text-destructive">
                  {errors.confirm.message}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Create password &amp; continue
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
