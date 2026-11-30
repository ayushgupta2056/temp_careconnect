import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { getContent } from "@/lib/services/settings";
import { PageHeader } from "../../_components/page-header";
import { ContentForm } from "../../_components/content-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Content" };

export default async function ContentPage() {
  await requirePageRole("admin");
  const content = await getContent();
  return (
    <>
      <PageHeader title="Site content" kicker="Landing page copy" />
      <ContentForm initial={content} />
    </>
  );
}
