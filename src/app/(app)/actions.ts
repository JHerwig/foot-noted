"use server";

import { redirect } from "next/navigation";
import { logout } from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getSessionGateway } from "../_lib/session";

export async function logoutAction(): Promise<void> {
  await logout({ gateway: await getSessionGateway() });
  redirect(ROUTES.login);
}
