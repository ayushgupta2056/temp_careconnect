import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { FormField } from "../form-schema";
import type { PriceBreakdown } from "../pricing";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () => ts("updated_at").notNull().defaultNow();

export const roleEnum = pgEnum("user_role", ["admin", "volunteer"]);
export const eventStatusEnum = pgEnum("event_status", ["draft", "published", "closed", "completed"]);
export const bookingStatusEnum = pgEnum("booking_status", [
  "pending",
  "paid",
  "confirmed",
  "failed",
  "expired",
  "refunded",
  "cancelled",
]);

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    tagline: text("tagline").notNull().default(""),
    description: text("description").notNull().default(""),
    bannerUrl: text("banner_url"),
    gallery: jsonb("gallery").$type<string[]>().notNull().default([]),
    status: eventStatusEnum("status").notNull().default("draft"),
    startsAt: ts("starts_at").notNull(),
    endsAt: ts("ends_at"),
    venueName: text("venue_name").notNull().default(""),
    venueAddress: text("venue_address").notNull().default(""),
    mapsUrl: text("maps_url"),
    city: text("city").notNull().default(""),
    capacity: integer("capacity").notNull(),
    seatsHeld: integer("seats_held").notNull().default(0),
    seatsSold: integer("seats_sold").notNull().default(0),
    maxPerBooking: integer("max_per_booking").notNull().default(6),
    bookingOpensAt: ts("booking_opens_at"),
    bookingClosesAt: ts("booking_closes_at"),
    includes: jsonb("includes").$type<string[]>().notNull().default([]),
    rules: text("rules").notNull().default(""),
    cancellationPolicy: text("cancellation_policy").notNull().default(""),
    accent: text("accent").notNull().default("volt"),
    formVersion: integer("form_version").notNull().default(1),
    scannerPinHash: text("scanner_pin_hash"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("events_capacity_nonneg", sql`${t.capacity} >= 0`),
    check("events_held_nonneg", sql`${t.seatsHeld} >= 0`),
    check("events_sold_nonneg", sql`${t.seatsSold} >= 0`),
    check("events_within_capacity", sql`${t.seatsHeld} + ${t.seatsSold} <= ${t.capacity}`),
    check("events_max_per_booking", sql`${t.maxPerBooking} between 1 and 50`),
    index("events_status_starts_idx").on(t.status, t.startsAt),
  ],
);

export const runCategories = pgTable(
  "run_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    distanceM: integer("distance_m"),
    description: text("description").notNull().default(""),
    pricePaise: integer("price_paise").notNull(),
    capacity: integer("capacity").notNull(),
    seatsHeld: integer("seats_held").notNull().default(0),
    seatsSold: integer("seats_sold").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    check("cat_price_nonneg", sql`${t.pricePaise} >= 0`),
    check("cat_capacity_nonneg", sql`${t.capacity} >= 0`),
    check("cat_held_nonneg", sql`${t.seatsHeld} >= 0`),
    check("cat_sold_nonneg", sql`${t.seatsSold} >= 0`),
    check("cat_within_capacity", sql`${t.seatsHeld} + ${t.seatsSold} <= ${t.capacity}`),
    index("run_categories_event_idx").on(t.eventId),
  ],
);

export const eventFormSchemas = pgTable(
  "event_form_schemas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    fields: jsonb("fields").$type<FormField[]>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique("event_form_version_uq").on(t.eventId, t.version)],
);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "restrict" }),
    status: bookingStatusEnum("status").notNull().default("pending"),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull(),
    quantity: integer("quantity").notNull(),
    subtotalPaise: integer("subtotal_paise").notNull(),
    feePaise: integer("fee_paise").notNull().default(0),
    taxPaise: integer("tax_paise").notNull().default(0),
    gatewayFeePaise: integer("gateway_fee_paise").notNull().default(0),
    totalPaise: integer("total_paise").notNull(),
    estimatedGatewayCostPaise: integer("estimated_gateway_cost_paise").notNull().default(0),
    pricing: jsonb("pricing").$type<PriceBreakdown>().notNull(),
    formVersion: integer("form_version").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    holdExpiresAt: ts("hold_expires_at").notNull(),
    holdReleased: boolean("hold_released").notNull().default(false),
    reviewReason: text("review_reason"),
    confirmedAt: ts("confirmed_at"),
    emailSentAt: ts("email_sent_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("bookings_amounts_nonneg", sql`${t.subtotalPaise} >= 0 and ${t.feePaise} >= 0 and ${t.taxPaise} >= 0 and ${t.gatewayFeePaise} >= 0 and ${t.totalPaise} >= 0`),
    check("bookings_quantity_pos", sql`${t.quantity} > 0`),
    index("bookings_event_status_idx").on(t.eventId, t.status),
    index("bookings_email_idx").on(t.contactEmail),
    index("bookings_hold_idx").on(t.status, t.holdExpiresAt),
  ],
);

export const attendees = pgTable(
  "attendees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    fullName: text("full_name").notNull(),
    age: integer("age"),
    instagram: text("instagram"),
    categoryId: uuid("category_id").notNull().references(() => runCategories.id, { onDelete: "restrict" }),
    answers: jsonb("answers").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [
    unique("attendee_position_uq").on(t.bookingId, t.position),
    index("attendees_booking_idx").on(t.bookingId),
    index("attendees_category_idx").on(t.categoryId),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    orderId: text("order_id").notNull().unique(),
    paymentId: text("payment_id").unique(),
    amountPaise: integer("amount_paise").notNull(),
    capturedAmountPaise: integer("captured_amount_paise"),
    currency: text("currency").notNull().default("INR"),
    status: text("status").notNull().default("created"), // created | captured | failed
    method: text("method"),
    errorReason: text("error_reason"),
    raw: jsonb("raw").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("payments_amount_nonneg", sql`${t.amountPaise} >= 0`),
    index("payments_booking_idx").on(t.bookingId),
  ],
);

export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(), // provider event id (x-razorpay-event-id) or body hash
  provider: text("provider").notNull(),
  type: text("type").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  outcome: text("outcome"),
  receivedAt: ts("received_at").notNull().defaultNow(),
});

export const checkins = pgTable(
  "checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    attendeeId: uuid("attendee_id").notNull().references(() => attendees.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    byLabel: text("by_label").notNull(),
    byProfileId: uuid("by_profile_id").references(() => profiles.id, { onDelete: "set null" }),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("checkins_attendee_uq").on(t.attendeeId), index("checkins_event_idx").on(t.eventId)],
);

export const volunteerAssignments = pgTable(
  "volunteer_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [unique("volunteer_event_uq").on(t.profileId, t.eventId)],
);

/** Named scanner PINs: one per volunteer per event, so check-ins are attributed to a person. */
export const scannerPins = pgTable(
  "scanner_pins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    pinHash: text("pin_hash").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("scanner_pins_event_idx").on(t.eventId)],
);

/** Anonymous page views (no IPs stored; visitor = salted one-way hash). */
export const pageViews = pgTable(
  "page_views",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    at: ts("at").notNull().defaultNow(),
    path: text("path").notNull(),
    visitor: text("visitor").notNull(),
    referrer: text("referrer"),
    device: text("device"),
    country: text("country"),
  },
  (t) => [index("page_views_at_idx").on(t.at), index("page_views_visitor_idx").on(t.visitor)],
);

export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

export const galleryImages = pgTable("gallery_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  url: text("url").notNull(),
  alt: text("alt").notNull().default(""),
  caption: text("caption").notNull().default(""),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
  width: integer("width"),
  height: integer("height"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    actor: text("actor").notNull().default("system"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("audit_entity_idx").on(t.entity, t.entityId)],
);

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedAt: updatedAt(),
});

export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    to: text("to_address").notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    text: text("text").notNull().default(""),
    attachments: jsonb("attachments").$type<{ filename: string; contentBase64: string; contentType: string; contentId?: string }[]>().notNull().default([]),
    status: text("status").notNull().default("queued"), // queued | sent | failed | captured (outbox provider)
    provider: text("provider"),
    providerMessageId: text("provider_message_id"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    nextAttemptAt: ts("next_attempt_at").notNull().defaultNow(),
    sentAt: ts("sent_at"),
    createdAt: createdAt(),
  },
  (t) => [index("outbox_status_idx").on(t.status, t.nextAttemptAt), index("outbox_booking_idx").on(t.bookingId)],
);

export type Event = typeof events.$inferSelect;
export type RunCategory = typeof runCategories.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type Attendee = typeof attendees.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type GalleryImage = typeof galleryImages.$inferSelect;
export type BookingStatus = (typeof bookingStatusEnum.enumValues)[number];
export type EventStatus = (typeof eventStatusEnum.enumValues)[number];
