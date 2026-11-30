module.exports = [
"[externals]/assert [external] (assert, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("assert", () => require("assert"));

module.exports = mod;
}),
"[externals]/buffer [external] (buffer, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("buffer", () => require("buffer"));

module.exports = mod;
}),
"[externals]/zlib [external] (zlib, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("zlib", () => require("zlib"));

module.exports = mod;
}),
"[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .checkins>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "schema",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript)");
}),
"[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .emailOutbox>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "schema",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript)");
}),
"[project]/src/lib/email/confirmation.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {
__turbopack_context__.s([
    "buildConfirmationEmail",
    ()=>buildConfirmationEmail,
    "resendConfirmation",
    ()=>resendConfirmation,
    "sendConfirmationEmail",
    ()=>sendConfirmationEmail,
    "sweepMissingConfirmations",
    ()=>sweepMissingConfirmations
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/expressions/conditions.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$select$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/expressions/select.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/sql.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$rsc$2f$react$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/rsc/react.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/lib/db/index.ts [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .bookings>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .emailOutbox>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/env.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$money$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/money.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/qr.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2d$token$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/qr-token.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/services/bookings.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/services/settings.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$tickets$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/tickets.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/utils.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/email/outbox.ts [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$tickets$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$tickets$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
;
;
;
;
;
;
;
;
;
/**
 * CONTRACT (implemented by the email/QR module):
 *  - sendConfirmationEmail(bookingId): idempotent; queues + sends the confirmation once per booking.
 *  - resendConfirmation(bookingId): admin action; always queues a fresh send.
 */ const INSTAGRAM_URL = "https://www.instagram.com/chal.dod/";
const WHAT_TO_BRING = [
    "This QR code: on your phone or printed. One QR checks in your whole group.",
    "Comfy running shoes and a water bottle.",
    "A photo ID for every runner in your group.",
    "Get there 30 minutes before flag-off for check-in and warm-up."
];
async function loadDetail(bookingId) {
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const [b] = await db.select({
        code: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.code
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.id, bookingId));
    return b ? (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getBookingByCode"])(b.code) : null;
}
async function buildConfirmationEmail(d, kind) {
    const { booking, event, attendees } = d;
    const links = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$tickets$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ticketLinks"])(booking.code);
    const [{ render }, { ConfirmationEmail }, settings, qrPng] = await Promise.all([
        __turbopack_context__.A("[project]/node_modules/@react-email/render/dist/node/index.mjs [app-route] (ecmascript, async loader)"),
        __turbopack_context__.A("[project]/src/lib/email/templates/confirmation.tsx [app-route] (ecmascript, async loader)"),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$settings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSettings"])().catch(()=>null),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["qrPngBuffer"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2d$token$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["signQrToken"])(booking.code, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].qrSecret), 600)
    ]);
    const supportEmail = settings?.supportEmail || __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].supportEmail;
    const dateLine = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["formatEventDate"])(event.startsAt, {
        year: "numeric"
    });
    const timeLine = `${(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$utils$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["formatEventTime"])(event.startsAt)} IST`;
    const venue = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$tickets$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["venueLine"])(event);
    const maps = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$tickets$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["mapsLink"])(event);
    const total = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$money$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["formatINR"])(booking.totalPaise);
    const html = await render(/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$rsc$2f$react$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createElement"])(ConfirmationEmail, {
        leadName: booking.contactName,
        eventTitle: event.title,
        dateLine,
        timeLine,
        venue,
        mapsUrl: maps,
        attendees: attendees.map((a)=>({
                name: a.fullName,
                category: a.categoryName
            })),
        code: booking.code,
        totalPaid: total,
        ticketUrl: links.page,
        calendarUrl: links.calendar,
        qrSrc: "cid:qr",
        qrFallbackUrl: links.qrPng,
        whatToBring: WHAT_TO_BRING,
        supportEmail,
        instagramUrl: INSTAGRAM_URL
    }));
    const text = [
        `YOU'RE IN! ${event.title}`,
        "",
        `Hey ${booking.contactName.split(" ")[0]}, your ${attendees.length === 1 ? "spot is" : `${attendees.length} spots are`} confirmed.`,
        "",
        `Booking ID: ${booking.code}`,
        `Date: ${dateLine}, ${timeLine}`,
        `Venue: ${venue}`,
        `Map: ${maps}`,
        "",
        "Runners:",
        ...attendees.map((a)=>`  - ${a.fullName} (${a.categoryName})`),
        "",
        `Total paid: ${total}`,
        "",
        `Your ticket + QR: ${links.page}`,
        `QR image: ${links.qrPng}`,
        `Add to calendar: ${links.calendar}`,
        "",
        "What to bring:",
        ...WHAT_TO_BRING.map((w)=>`  - ${w}`),
        "",
        `Questions? ${supportEmail}`,
        `Instagram: @chal.dod ${INSTAGRAM_URL}`
    ].join("\n");
    const qrB64 = qrPng.toString("base64");
    let ticketB64 = qrB64;
    try {
        // The downloadable attachment is the full race-bib ticket; fall back to the bare QR.
        const { renderTicketImage } = await __turbopack_context__.A("[project]/src/lib/ticket-image.tsx [app-route] (ecmascript, async loader)");
        const img = await renderTicketImage(d);
        ticketB64 = Buffer.from(await img.arrayBuffer()).toString("base64");
    } catch (e) {
        console.warn("[email] bib render failed, attaching QR only", e);
    }
    const attachments = [
        {
            filename: "qr.png",
            contentBase64: qrB64,
            contentType: "image/png",
            contentId: "qr"
        },
        {
            filename: `chaldod-ticket-${booking.code}.png`,
            contentBase64: ticketB64,
            contentType: "image/png"
        }
    ];
    return {
        bookingId: booking.id,
        kind,
        to: booking.contactEmail,
        subject: `You're in! ${event.title} · ${booking.code}`,
        html,
        text,
        attachments
    };
}
async function sendConfirmationEmail(bookingId) {
    try {
        const d = await loadDetail(bookingId);
        if (!d || d.booking.status !== "confirmed") return;
        const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
        const existing = await db.select({
            id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id,
            status: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.status,
            attempts: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.attempts
        }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.bookingId, bookingId), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.kind, "confirmation"))).orderBy((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$select$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["desc"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.createdAt));
        if (existing.some((r)=>[
                "sent",
                "captured",
                "queued"
            ].includes(r.status))) return;
        const retryable = existing.find((r)=>r.status === "failed" && r.attempts < __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["MAX_ATTEMPTS"]);
        if (retryable) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["deliver"])(retryable.id);
            return;
        }
        const email = await buildConfirmationEmail(d, "confirmation");
        // Serialise on the booking row so two concurrent callers can't both insert.
        const id = await db.transaction(async (tx)=>{
            await tx.select({
                id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.id
            }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.id, bookingId)).for("update");
            const [dupe] = await tx.select({
                id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id
            }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.bookingId, bookingId), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.kind, "confirmation"), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["inArray"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.status, [
                "sent",
                "captured",
                "queued"
            ])));
            if (dupe) return null;
            return (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["insertOutbox"])(tx, email);
        });
        if (id) await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["deliver"])(id);
    } catch (e) {
        console.error("[email] sendConfirmationEmail failed (cron sweep will retry)", bookingId, e);
    }
}
async function resendConfirmation(bookingId) {
    const d = await loadDetail(bookingId);
    if (!d) throw new Error("Booking not found");
    if (d.booking.status !== "confirmed") throw new Error("Only confirmed bookings can be emailed a ticket");
    const email = await buildConfirmationEmail(d, "confirmation_resend");
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const id = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["insertOutbox"])(db, email);
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$email$2f$outbox$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["deliver"])(id);
}
async function sweepMissingConfirmations(limit = 10) {
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const rows = await db.select({
        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.id
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.status, "confirmed"), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isNull"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.emailSentAt), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["gte"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.confirmedAt, new Date(Date.now() - 14 * 86_400_000)), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["notExists"])(db.select({
        one: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["sql"]`1`
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.bookingId, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.id), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["inArray"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.kind, [
        "confirmation",
        "confirmation_resend"
    ])))))).limit(limit);
    for (const r of rows)await sendConfirmationEmail(r.id);
    return rows.length;
}
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/src/lib/email/outbox.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {
__turbopack_context__.s([
    "MAX_ATTEMPTS",
    ()=>MAX_ATTEMPTS,
    "backoffMs",
    ()=>backoffMs,
    "deliver",
    ()=>deliver,
    "enqueueEmail",
    ()=>enqueueEmail,
    "insertOutbox",
    ()=>insertOutbox,
    "processOutbox",
    ()=>processOutbox
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/expressions/conditions.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/sql.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/lib/db/index.ts [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .emailOutbox>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .bookings>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/env.ts [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
const MAX_ATTEMPTS = 6;
/** Delay before retry N (after the Nth failed attempt). */ const BACKOFF_MS = [
    60_000,
    5 * 60_000,
    15 * 60_000,
    60 * 60_000,
    6 * 60 * 60_000
];
/** While a row is being delivered it is "leased" so a concurrent cron tick won't send it twice. */ const LEASE_MS = 2 * 60_000;
const RESEND_TIMEOUT_MS = 15_000;
/** Kinds that count as "the booking's confirmation email went out". */ const CONFIRMATION_KINDS = [
    "confirmation",
    "confirmation_resend"
];
function backoffMs(attempts) {
    return BACKOFF_MS[Math.min(Math.max(attempts, 1), BACKOFF_MS.length) - 1];
}
async function insertOutbox(db, input) {
    const [row] = await db.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).values({
        bookingId: input.bookingId ?? null,
        kind: input.kind,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text ?? "",
        attachments: input.attachments ?? [],
        status: "queued",
        provider: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].emailProvider
    }).returning({
        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id
    });
    return row.id;
}
async function enqueueEmail(input) {
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const id = await insertOutbox(db, input);
    return deliver(id);
}
async function processOutbox(limit = 20) {
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const due = await db.select({
        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["inArray"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.status, [
        "queued",
        "failed"
    ]), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["lt"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.attempts, MAX_ATTEMPTS), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["lte"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.nextAttemptAt, new Date()))).orderBy(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.nextAttemptAt).limit(Math.max(1, Math.min(limit, 100)));
    const counts = {
        picked: due.length,
        sent: 0,
        captured: 0,
        failed: 0,
        skipped: 0
    };
    for (const { id } of due){
        const r = await deliver(id);
        counts[r.status]++;
    }
    return counts;
}
async function deliver(id) {
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    let row;
    try {
        [row] = await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).set({
            nextAttemptAt: new Date(Date.now() + LEASE_MS)
        }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id, id), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["inArray"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.status, [
            "queued",
            "failed"
        ]), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["lt"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.attempts, MAX_ATTEMPTS), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["lte"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.nextAttemptAt, new Date()))).returning();
    } catch (e) {
        console.error("[email] could not claim outbox row", id, e);
        return {
            id,
            status: "skipped",
            error: "claim_failed"
        };
    }
    if (!row) return {
        id,
        status: "skipped"
    };
    const provider = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].emailProvider;
    try {
        let providerMessageId = null;
        let status;
        if (provider === "resend") {
            providerMessageId = await sendViaResend(row);
            status = "sent";
        } else {
            status = "captured";
        }
        const now = new Date();
        await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).set({
            status,
            provider,
            providerMessageId,
            attempts: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["sql"]`${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.attempts} + 1`,
            lastError: null,
            sentAt: now
        }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id, row.id));
        if (row.bookingId && CONFIRMATION_KINDS.includes(row.kind)) {
            await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings).set({
                emailSentAt: now
            }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$bookings$3e$__["schema"].bookings.id, row.bookingId));
        }
        return {
            id: row.id,
            status
        };
    } catch (e) {
        const message = (e instanceof Error ? e.message : String(e)).slice(0, 1000);
        const attempts = row.attempts + 1;
        try {
            await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox).set({
                status: "failed",
                provider,
                attempts,
                lastError: message,
                nextAttemptAt: new Date(Date.now() + backoffMs(attempts))
            }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$emailOutbox$3e$__["schema"].emailOutbox.id, row.id));
        } catch (e2) {
            console.error("[email] could not record failure", row.id, e2);
        }
        console.error(`[email] delivery failed (attempt ${attempts}/${MAX_ATTEMPTS})`, row.id, message);
        return {
            id: row.id,
            status: "failed",
            error: message
        };
    }
}
async function sendViaResend(row) {
    if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].resendApiKey) throw new Error("RESEND_API_KEY is not set");
    const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].resendApiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].emailFrom,
            to: [
                row.to
            ],
            subject: row.subject,
            html: row.html,
            text: row.text || undefined,
            attachments: row.attachments.length ? row.attachments.map((a)=>({
                    filename: a.filename,
                    content: a.contentBase64,
                    content_type: a.contentType || undefined,
                    content_id: a.contentId || undefined
                })) : undefined
        }),
        signal: AbortSignal.timeout(RESEND_TIMEOUT_MS)
    });
    const body = await res.text();
    if (!res.ok) throw new Error(`resend ${res.status}: ${body.slice(0, 500)}`);
    try {
        const json = JSON.parse(body);
        return json.id ?? null;
    } catch  {
        return null;
    }
}
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/src/lib/qr-token.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "QR_PREFIX",
    ()=>QR_PREFIX,
    "signQrToken",
    ()=>signQrToken,
    "ticketAccessToken",
    ()=>ticketAccessToken,
    "verifyQrToken",
    ()=>verifyQrToken,
    "verifyTicketAccessToken",
    ()=>verifyTicketAccessToken
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/crypto.ts [app-route] (ecmascript)");
;
const QR_PREFIX = "CHALDOD:v1:";
const SIG_RE = /^[A-Za-z0-9_-]{43}$/;
function signQrToken(bookingCode, secret) {
    if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["BOOKING_CODE_RE"].test(bookingCode)) throw new Error("Invalid booking code");
    return `${QR_PREFIX}${bookingCode}.${(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hmacBase64Url"])(secret, `v1:${bookingCode}`)}`;
}
function verifyQrToken(raw, secret) {
    const text = raw.trim();
    if (!text.startsWith(QR_PREFIX)) return {
        ok: false,
        reason: "FORMAT"
    };
    const body = text.slice(QR_PREFIX.length);
    const dot = body.lastIndexOf(".");
    if (dot < 0) return {
        ok: false,
        reason: "FORMAT"
    };
    const code = body.slice(0, dot);
    const sig = body.slice(dot + 1);
    if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["BOOKING_CODE_RE"].test(code) || !SIG_RE.test(sig)) return {
        ok: false,
        reason: "FORMAT"
    };
    const expected = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hmacBase64Url"])(secret, `v1:${code}`);
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["safeEqual"])(sig, expected)) return {
        ok: false,
        reason: "SIGNATURE"
    };
    return {
        ok: true,
        bookingCode: code
    };
}
function ticketAccessToken(bookingCode, secret) {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hmacBase64Url"])(secret, `ticket:${bookingCode}`).slice(0, 32);
}
function verifyTicketAccessToken(bookingCode, token, secret) {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["safeEqual"])(token, ticketAccessToken(bookingCode, secret));
}
}),
"[project]/src/lib/qr.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "qrDataUrl",
    ()=>qrDataUrl,
    "qrPngBuffer",
    ()=>qrPngBuffer
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$qrcode$2f$lib$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/qrcode/lib/index.js [app-route] (ecmascript)");
;
;
const OPTS = {
    errorCorrectionLevel: "M",
    margin: 2,
    color: {
        dark: "#0B0B0F",
        light: "#FFFFFF"
    }
};
function qrDataUrl(text, size = 512) {
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$qrcode$2f$lib$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"].toDataURL(text, {
        ...OPTS,
        type: "image/png",
        width: size
    });
}
function qrPngBuffer(text, size = 600) {
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$qrcode$2f$lib$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"].toBuffer(text, {
        ...OPTS,
        type: "png",
        width: size
    });
}
}),
"[project]/src/lib/tickets.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {
__turbopack_context__.s([
    "checkinsForBooking",
    ()=>checkinsForBooking,
    "eventEnd",
    ()=>eventEnd,
    "hasTicketAccess",
    ()=>hasTicketAccess,
    "loadConfirmedTicket",
    ()=>loadConfirmedTicket,
    "loadTicket",
    ()=>loadTicket,
    "mapsLink",
    ()=>mapsLink,
    "ticketLinks",
    ()=>ticketLinks,
    "venueLine",
    ()=>venueLine
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/expressions/conditions.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/lib/db/index.ts [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$checkins$3e$__ = __turbopack_context__.i("[project]/src/lib/db/schema.ts [app-route] (ecmascript) <export * as schema .checkins>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/env.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/crypto.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2d$token$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/qr-token.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/services/bookings.ts [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
;
;
;
function ticketLinks(code, base = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].appUrl) {
    const t = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2d$token$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ticketAccessToken"])(code, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].ticketSecret);
    const q = `?t=${encodeURIComponent(t)}`;
    return {
        token: t,
        page: `${base}/booking/${code}${q}`,
        qrPng: `${base}/api/tickets/${code}/qr.png${q}`,
        ticketPng: `${base}/api/tickets/${code}/ticket.png${q}`,
        calendar: `${base}/api/tickets/${code}/calendar.ics${q}`
    };
}
function hasTicketAccess(code, token) {
    if (!token || !__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$crypto$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["BOOKING_CODE_RE"].test(code)) return false;
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$qr$2d$token$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["verifyTicketAccessToken"])(code, token, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$env$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["env"].ticketSecret);
}
async function loadTicket(code, token) {
    if (!hasTicketAccess(code, token)) return null;
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$services$2f$bookings$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getBookingByCode"])(code);
}
async function loadConfirmedTicket(code, token) {
    const d = await loadTicket(code, token);
    return d && d.booking.status === "confirmed" ? d : null;
}
async function checkinsForBooking(bookingId) {
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$index$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const rows = await db.select({
        attendeeId: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$checkins$3e$__["schema"].checkins.attendeeId,
        at: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$checkins$3e$__["schema"].checkins.at,
        byLabel: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$checkins$3e$__["schema"].checkins.byLabel
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$checkins$3e$__["schema"].checkins).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2f$schema$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__schema__$2e$checkins$3e$__["schema"].checkins.bookingId, bookingId));
    return new Map(rows.map((r)=>[
            r.attendeeId,
            {
                at: r.at,
                byLabel: r.byLabel
            }
        ]));
}
function eventEnd(e) {
    return e.endsAt && e.endsAt > e.startsAt ? e.endsAt : new Date(e.startsAt.getTime() + 2 * 3600_000);
}
function venueLine(e) {
    return [
        e.venueName,
        e.venueAddress
    ].filter((x)=>x && x.trim()).join(", ") || e.city || "Venue to be announced";
}
function mapsLink(e) {
    if (e.mapsUrl && /^https?:\/\//i.test(e.mapsUrl)) return e.mapsUrl;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueLine(e))}`;
}
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/src/lib/utils.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "ACCENTS",
    ()=>ACCENTS,
    "accentClass",
    ()=>accentClass,
    "cn",
    ()=>cn,
    "dateParts",
    ()=>dateParts,
    "formatDateTime",
    ()=>formatDateTime,
    "formatDistance",
    ()=>formatDistance,
    "formatEventDate",
    ()=>formatEventDate,
    "formatEventTime",
    ()=>formatEventTime
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$clsx$2f$dist$2f$clsx$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/clsx/dist/clsx.mjs [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$tailwind$2d$merge$2f$dist$2f$bundle$2d$mjs$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/tailwind-merge/dist/bundle-mjs.mjs [app-route] (ecmascript)");
;
;
function cn(...inputs) {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$tailwind$2d$merge$2f$dist$2f$bundle$2d$mjs$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["twMerge"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$clsx$2f$dist$2f$clsx$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["clsx"])(inputs));
}
const IST = "Asia/Kolkata";
function formatEventDate(d, opts = {}) {
    return new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: IST,
        ...opts
    }).format(new Date(d));
}
function formatEventTime(d) {
    return new Intl.DateTimeFormat("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: IST
    }).format(new Date(d)).toUpperCase();
}
function formatDateTime(d) {
    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: IST
    }).format(new Date(d));
}
function dateParts(d) {
    const date = new Date(d);
    const get = (o)=>new Intl.DateTimeFormat("en-IN", {
            timeZone: IST,
            ...o
        }).format(date);
    return {
        day: get({
            day: "2-digit"
        }),
        month: get({
            month: "short"
        }).toUpperCase(),
        weekday: get({
            weekday: "short"
        }).toUpperCase(),
        year: get({
            year: "numeric"
        })
    };
}
function formatDistance(m) {
    if (!m) return "";
    return m % 1000 === 0 ? `${m / 1000}K` : `${(m / 1000).toFixed(1)}K`;
}
const ACCENTS = {
    volt: "bg-volt",
    flare: "bg-flare",
    bubble: "bg-bubble",
    sky: "bg-sky"
};
function accentClass(a) {
    return ACCENTS[a ?? "volt"] ?? ACCENTS.volt;
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__0br_xacatanj2._.js.map