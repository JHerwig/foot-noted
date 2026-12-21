import type { Metadata } from "next";
import { AboutView, readAboutData } from "@/features/about";
import { Page } from "@/shared/layout/page";
import { protectPrivateArea } from "../../_lib/session";

export const metadata: Metadata = { title: "Über foot-noted" };

export default async function AboutPage() {
  await protectPrivateArea();
  const data = await readAboutData();

  return (
    <Page title="Über foot-noted">
      <AboutView data={data} />
    </Page>
  );
}
