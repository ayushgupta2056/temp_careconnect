import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { getDashboardStats } from "../_lib/stats";
import { PageHeader } from "../_components/page-header";
import { LiveDashboard } from "../_components/live-dashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const session = await requirePageRole("admin");
  const stats = await getDashboardStats();
  return (
    <>
      <PageHeader kicker={`Hey ${session.name || "admin"}`} title="Dashboard" />
      <LiveDashboard initial={stats} />
    </>
  );
}
