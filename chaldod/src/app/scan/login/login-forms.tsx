"use client";

import { KeyRound, LogIn, Mail } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { emailLoginAction, pinLoginAction, type ScanLoginState } from "./actions";

export type PinEventOption = { id: string; label: string };

function FormError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} role="alert" className="rounded-md border-2 border-ink bg-danger-bg px-3 py-2 font-semibold text-ink">
      {msg}
    </p>
  );
}

function EmailForm() {
  const [state, action, pending] = useActionState<ScanLoginState, FormData>(emailLoginAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field id="scan-email" label="Email" required>
        <Input id="scan-email" name="email" type="email" inputMode="email" autoComplete="username" required defaultValue={state.email} aria-describedby={state.error ? "email-form-error" : undefined} />
      </Field>
      <Field id="scan-password" label="Password" required>
        <Input id="scan-password" name="password" type="password" autoComplete="current-password" required aria-describedby={state.error ? "email-form-error" : undefined} />
      </Field>
      <FormError id="email-form-error" msg={state.error} />
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {!pending && <LogIn aria-hidden />} Start scanning
      </Button>
    </form>
  );
}

function PinForm({ events }: { events: PinEventOption[] }) {
  const [state, action, pending] = useActionState<ScanLoginState, FormData>(pinLoginAction, {});
  if (!events.length) {
    return (
      <p className="rounded-md border-2 border-border bg-muted p-4">
        No event has a scanner PIN right now. Ask the run lead for the PIN, or sign in with your volunteer email.
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field id="pin-event" label="Event" required>
        <Select id="pin-event" name="eventId" required defaultValue={state.eventId ?? events[0]?.id}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="pin-code" label="Your PIN" required help="4–8 digits, from the run lead.">
        <Input
          id="pin-code"
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="[0-9]{4,8}"
          minLength={4}
          maxLength={8}
          autoComplete="one-time-code"
          required
          className="font-display text-3xl tracking-[0.4em]"
          aria-describedby={state.error ? "pin-form-error" : "pin-code-help"}
        />
      </Field>
      <Field id="pin-name" label="Your name" help="Only needed for a shared event PIN. Personal PINs already know who you are.">
        <Input id="pin-name" name="name" autoComplete="given-name" maxLength={40} defaultValue={state.name} aria-describedby="pin-name-help" />
      </Field>
      <FormError id="pin-form-error" msg={state.error} />
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {!pending && <KeyRound aria-hidden />} Unlock scanner
      </Button>
    </form>
  );
}

export function ScanLoginForms({ events }: { events: PinEventOption[] }) {
  return (
    <Tabs defaultValue="email">
      <TabsList aria-label="Sign-in method" className="grid grid-cols-2">
        <TabsTrigger value="email" className="justify-center whitespace-nowrap px-2 text-lg sm:text-xl">
          <Mail aria-hidden /> Email
        </TabsTrigger>
        <TabsTrigger value="pin" className="justify-center whitespace-nowrap px-2 text-lg sm:text-xl">
          <KeyRound aria-hidden /> PIN
        </TabsTrigger>
      </TabsList>
      <TabsContent value="email">
        <EmailForm />
      </TabsContent>
      <TabsContent value="pin">
        <PinForm events={events} />
      </TabsContent>
    </Tabs>
  );
}
