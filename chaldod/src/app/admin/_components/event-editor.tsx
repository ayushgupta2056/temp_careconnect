"use client";

import { useState } from "react";
import { ClipboardList, Info, ListOrdered, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CategoriesEditor, type AdminCategory } from "./categories-editor";
import { EventDetailsForm, type EventFormValues } from "./event-details-form";
import { EventVolunteers } from "./event-volunteers";
import { FormBuilder, type FormVersion } from "./form-builder";

const TABS = ["details", "categories", "form", "volunteers"] as const;
type Tab = (typeof TABS)[number];

export function EventEditor(props: {
  eventId: string;
  initialTab?: string;
  details: EventFormValues;
  seats: { held: number; sold: number };
  bookings: number;
  categories: AdminCategory[];
  formVersion: number;
  versions: FormVersion[];
  volunteers: { id: string; name: string; email: string; active: boolean }[];
  assigned: string[];
  pinSet: boolean;
  namedPins: { id: string; name: string; createdAt: string }[];
}) {
  const [tab, setTab] = useState<Tab>(TABS.includes(props.initialTab as Tab) ? (props.initialTab as Tab) : "details");
  const onChange = (v: string) => {
    setTab(v as Tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", v);
    window.history.replaceState(null, "", url);
  };
  return (
    <Tabs value={tab} onValueChange={onChange}>
      <TabsList aria-label="Event sections">
        <TabsTrigger value="details"><Info aria-hidden /> Details</TabsTrigger>
        <TabsTrigger value="categories"><ListOrdered aria-hidden /> Run categories ({props.categories.length})</TabsTrigger>
        <TabsTrigger value="form"><ClipboardList aria-hidden /> Booking form</TabsTrigger>
        <TabsTrigger value="volunteers"><Users aria-hidden /> Volunteers / PIN</TabsTrigger>
      </TabsList>
      <TabsContent value="details">
        <EventDetailsForm eventId={props.eventId} initial={props.details} seats={props.seats} bookings={props.bookings} />
      </TabsContent>
      <TabsContent value="categories">
        <CategoriesEditor eventId={props.eventId} categories={props.categories} eventCapacity={Number(props.details.capacity)} />
      </TabsContent>
      <TabsContent value="form">
        <FormBuilder eventId={props.eventId} currentVersion={props.formVersion} versions={props.versions} categories={props.categories.filter((c) => c.active)} />
      </TabsContent>
      <TabsContent value="volunteers">
        <EventVolunteers eventId={props.eventId} volunteers={props.volunteers} assigned={props.assigned} pinSet={props.pinSet} namedPins={props.namedPins} />
      </TabsContent>
    </Tabs>
  );
}
