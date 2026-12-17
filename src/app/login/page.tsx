import type { Metadata } from "next";
import { LoginForm } from "@/features/auth";
import { redirectIfSignedIn } from "../_lib/session";
import { loginAction } from "./actions";

export const metadata: Metadata = { title: "Anmelden" };

export default async function LoginPage() {
  await redirectIfSignedIn();

  return (
    <main className="bg-bg flex min-h-dvh items-center justify-center p-4">
      <LoginForm action={loginAction} />
    </main>
  );
}
