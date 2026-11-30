import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { requirePageRole } from "@/lib/auth/session";
import { getContent } from "@/lib/services/settings";
import { AdminShell } from "../_components/shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · Chal Dod" }, robots: { index: false, follow: false } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageRole("admin");
  const content = await getContent();
  const banner = content.isDemo ? (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-[3px] border-ink bg-warning-bg px-4 py-2.5 text-sm font-semibold text-ink sm:px-6 lg:px-8">
      <TriangleAlert aria-hidden className="size-4 shrink-0" />
      <span>Demo content is live — replace it in Content.</span>
      <Link href="/admin/content" className="underline underline-offset-4">Edit content</Link>
    </div>
  ) : null;
  return (
    <AdminShell name={session.name} banner={banner}>
      {children}
    </AdminShell>
  );
}
