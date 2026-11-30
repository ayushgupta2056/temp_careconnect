import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageRole } from "@/lib/auth/session";
import { PageHeader } from "../../../_components/page-header";
import { EventDetailsForm } from "../../../_components/event-details-form";
import { NEW_EVENT_DEFAULTS } from "../../../_lib/events";

export const metadata: Metadata = { title: "New event" };

export default async function NewEventPage() {
  await requirePageRole("admin");
  return (
    <>
      <PageHeader kicker={<Link href="/admin/events" className="inline-flex items-center gap-1 hover:underline"><ArrowLeft className="size-4" aria-hidden /> Events</Link>} title="New event" />
      <p className="mb-5 max-w-2xl text-muted-foreground">Start with the basics. New events are saved as drafts; you&apos;ll add run categories and tweak the booking form next.</p>
      <EventDetailsForm initial={NEW_EVENT_DEFAULTS} />
    </>
  );
}
