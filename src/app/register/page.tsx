import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth";
import { redirectSignedInUser } from "../_lib/session";
import { registerAction } from "./actions";

export const metadata: Metadata = { title: "Registrieren" };

export default async function RegisterPage() {
  await redirectSignedInUser();

  return (
    <main className="bg-bg flex min-h-dvh items-center justify-center p-4">
      <RegisterForm action={registerAction} />
    </main>
  );
}
