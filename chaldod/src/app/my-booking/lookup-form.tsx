"use client";

import { ArrowRight } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, fieldAria, Input } from "@/components/ui/field";
import { lookupBooking, type LookupState } from "./actions";

export function LookupForm() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupBooking, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="space-y-5" aria-describedby={state.error ? "lookup-error" : undefined}>
      {state.error && (
        <div id="lookup-error" role="alert" className="brutal-sm bg-danger-bg p-4 font-semibold text-ink">
          {state.error}
        </div>
      )}
      <Field id="email" label="Email" required error={fe.email} help="The email you used while booking.">
        <Input
          {...fieldAria("email", fe.email, true)}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          placeholder="you@example.com"
        />
      </Field>
      <Field id="code" label="Booking ID" required error={fe.code} help="Looks like CHD-7K2M9Q. It's in your confirmation email.">
        <Input
          {...fieldAria("code", fe.code, true)}
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          defaultValue={state.values?.code}
          placeholder="CHD-XXXXXX"
          className="font-display text-2xl tracking-[0.12em] uppercase placeholder:font-sans placeholder:text-base placeholder:tracking-normal"
        />
      </Field>
      <Button type="submit" size="lg" loading={pending} className="w-full">
        {pending ? "Looking…" : "Find my ticket"} {!pending && <ArrowRight aria-hidden />}
      </Button>
    </form>
  );
}
