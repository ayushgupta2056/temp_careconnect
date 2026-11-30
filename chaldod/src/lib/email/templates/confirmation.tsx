import { Body, Button, Column, Container, Head, Heading, Hr, Html, Img, Link, Preview, Row, Section, Text } from "@react-email/components";

export type ConfirmationEmailProps = {
  leadName: string;
  eventTitle: string;
  dateLine: string; // "Sun, 13 Dec 2026"
  timeLine: string; // "6:00 AM IST"
  venue: string;
  mapsUrl: string;
  attendees: { name: string; category: string }[];
  code: string;
  totalPaid: string; // formatted INR
  ticketUrl: string;
  calendarUrl: string;
  qrSrc: string; // "cid:qr"
  qrFallbackUrl: string;
  whatToBring: string[];
  supportEmail: string;
  instagramUrl: string;
};

const INK = "#0A0A0A";
const BONE = "#F4F1EA";
const LIME = "#D4FF3A";
const MUTED = "#5E5A52";
const RULE = "#D9D3C5";
const display = "'Bebas Neue', Impact, 'Arial Narrow Bold', 'Helvetica Neue', Arial, sans-serif";
const sans = "'Source Sans 3', 'Segoe UI', Helvetica, Arial, sans-serif";

const label = { margin: 0, fontFamily: sans, fontSize: "12px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase" as const, color: MUTED };
const value = { margin: "2px 0 0", fontFamily: sans, fontSize: "17px", lineHeight: "24px", fontWeight: 600, color: INK };

export function ConfirmationEmail(p: ConfirmationEmailProps) {
  const n = p.attendees.length;
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>{`You're in! ${p.eventTitle} · ${p.dateLine} · Booking ${p.code}`}</Preview>
      <Body style={{ margin: 0, padding: "24px 0", backgroundColor: BONE, fontFamily: sans, color: INK }}>
        <Container style={{ width: "100%", maxWidth: "600px", margin: "0 auto", padding: "0 12px" }}>
          {/* Header */}
          <Section style={{ backgroundColor: INK, padding: "18px 28px" }}>
            <Row>
              <Column>
                <Text style={{ margin: 0, fontFamily: display, fontSize: "30px", lineHeight: "30px", letterSpacing: "4px", color: "#FFFFFF", fontWeight: 700 }}>
                  CHAL DOD
                </Text>
              </Column>
              <Column align="right">
                <Text style={{ margin: 0, fontFamily: sans, fontSize: "12px", fontWeight: 700, letterSpacing: "2px", color: "#BFB9AC" }}>VADODARA · RUN CLUB</Text>
              </Column>
            </Row>
          </Section>

          {/* Hero */}
          <Section style={{ backgroundColor: INK, padding: "30px 28px 30px", borderTop: "1px solid #2A2A2A" }}>
            <Heading as="h1" style={{ margin: 0, fontFamily: display, fontSize: "60px", lineHeight: "56px", letterSpacing: "2px", color: "#FFFFFF", fontWeight: 700 }}>
              YOU&apos;RE IN.
            </Heading>
            <Text style={{ margin: "12px 0 0", fontFamily: sans, fontSize: "18px", lineHeight: "26px", color: "#E6E1D6" }}>
              Hey {p.leadName.split(" ")[0]}, your {n === 1 ? "spot is" : `${n} spots are`} locked for <strong>{p.eventTitle}</strong>. See you at the start line.
            </Text>
          </Section>

          <Section style={{ backgroundColor: LIME, height: "8px", lineHeight: "8px", fontSize: "1px" }}>&nbsp;</Section>

          {/* Ticket body */}
          <Section style={{ backgroundColor: "#FFFFFF", border: `1px solid ${RULE}`, borderTop: "none", padding: "28px" }}>
            <Row>
              <Column style={{ verticalAlign: "top", paddingBottom: "14px" }}>
                <Text style={label}>Event</Text>
                <Text style={{ ...value, fontFamily: display, fontSize: "28px", lineHeight: "30px", fontWeight: 700 }}>{p.eventTitle.toUpperCase()}</Text>
              </Column>
            </Row>
            <Row>
              <Column style={{ verticalAlign: "top", width: "50%", paddingBottom: "14px" }}>
                <Text style={label}>Date</Text>
                <Text style={value}>{p.dateLine}</Text>
              </Column>
              <Column style={{ verticalAlign: "top", width: "50%", paddingBottom: "14px" }}>
                <Text style={label}>Flag-off</Text>
                <Text style={value}>{p.timeLine}</Text>
              </Column>
            </Row>
            <Row>
              <Column style={{ verticalAlign: "top", paddingBottom: "18px" }}>
                <Text style={label}>Venue</Text>
                <Text style={value}>{p.venue}</Text>
                <Link href={p.mapsUrl} style={{ fontFamily: sans, fontSize: "15px", fontWeight: 700, color: INK, textDecoration: "underline" }}>
                  Open in Google Maps →
                </Link>
              </Column>
            </Row>

            {/* QR */}
            <Section style={{ border: `2px solid ${INK}`, padding: "22px", textAlign: "center" as const }}>
              <Text style={{ ...label, textAlign: "center" as const }}>Your check-in QR</Text>
              <Img src={p.qrSrc} width="240" height="240" alt={`Check-in QR code for booking ${p.code}`} style={{ display: "block", margin: "12px auto", border: `1px solid ${RULE}` }} />
              <Text style={{ margin: "4px 0 0", fontFamily: display, fontSize: "40px", lineHeight: "40px", letterSpacing: "4px", color: INK, fontWeight: 700 }}>{p.code}</Text>
              <Text style={{ margin: "8px 0 0", fontFamily: sans, fontSize: "14px", lineHeight: "20px", color: MUTED }}>
                One QR checks in your whole group. QR not showing?{" "}
                <Link href={p.qrFallbackUrl} style={{ color: INK, fontWeight: 700, textDecoration: "underline" }}>
                  Open it here
                </Link>
                .
              </Text>
            </Section>

            <Section style={{ textAlign: "center" as const, padding: "22px 0 6px" }}>
              <Button
                href={p.ticketUrl}
                style={{ backgroundColor: LIME, color: INK, border: `2px solid ${INK}`, borderRadius: "4px", padding: "15px 30px", fontFamily: display, fontSize: "22px", letterSpacing: "2px", fontWeight: 700, textDecoration: "none" }}
              >
                VIEW MY TICKET
              </Button>
              <Text style={{ margin: "12px 0 0", fontFamily: sans, fontSize: "14px", color: MUTED }}>
                <Link href={p.calendarUrl} style={{ color: INK, fontWeight: 700, textDecoration: "underline" }}>
                  Add to calendar
                </Link>
              </Text>
            </Section>

            <Hr style={{ borderColor: RULE, borderWidth: "1px 0 0", margin: "22px 0" }} />

            {/* Runners */}
            <Text style={label}>{n === 1 ? "Runner" : `Runners (${n})`}</Text>
            {p.attendees.map((a, i) => (
              <Row key={i} style={{ borderBottom: i === n - 1 ? "none" : `1px solid ${RULE}` }}>
                <Column style={{ padding: "8px 0" }}>
                  <Text style={{ ...value, margin: 0 }}>{a.name}</Text>
                </Column>
                <Column align="right" style={{ padding: "8px 0", width: "90px" }}>
                  <span style={{ display: "inline-block", border: `1.5px solid ${INK}`, borderRadius: "3px", padding: "2px 8px", letterSpacing: "1px", fontFamily: sans, fontSize: "13px", fontWeight: 700, color: INK }}>{a.category}</span>
                </Column>
              </Row>
            ))}

            <Hr style={{ borderColor: RULE, borderWidth: "1px 0 0", margin: "18px 0" }} />
            <Row>
              <Column>
                <Text style={label}>Booking ID</Text>
                <Text style={{ ...value, letterSpacing: "1px" }}>{p.code}</Text>
              </Column>
              <Column align="right">
                <Text style={{ ...label, textAlign: "right" as const }}>Total paid</Text>
                <Text style={{ ...value, fontSize: "22px", textAlign: "right" as const }}>{p.totalPaid}</Text>
              </Column>
            </Row>

            {p.whatToBring.length > 0 && (
              <>
                <Hr style={{ borderColor: RULE, borderWidth: "1px 0 0", margin: "18px 0" }} />
                <Text style={label}>What to bring</Text>
                {p.whatToBring.map((w, i) => (
                  <Text key={i} style={{ margin: "6px 0 0", fontFamily: sans, fontSize: "15px", lineHeight: "22px", color: INK }}>
                    —&nbsp;&nbsp;{w}
                  </Text>
                ))}
              </>
            )}
          </Section>

          {/* Footer */}
          <Section style={{ padding: "22px 8px 0", textAlign: "center" as const }}>
            <Text style={{ margin: 0, fontFamily: sans, fontSize: "14px", lineHeight: "21px", color: MUTED }}>
              Questions? Reply to this email or write to{" "}
              <Link href={`mailto:${p.supportEmail}`} style={{ color: INK, fontWeight: 700 }}>
                {p.supportEmail}
              </Link>
              .
            </Text>
            <Text style={{ margin: "8px 0 0", fontFamily: sans, fontSize: "14px", lineHeight: "21px", color: MUTED }}>
              Follow{" "}
              <Link href={p.instagramUrl} style={{ color: INK, fontWeight: 700 }}>
                @chal.dod
              </Link>{" "}
              on Instagram for route drops and race-day photos.
            </Text>
            <Text style={{ margin: "14px 0 0", fontFamily: sans, fontSize: "12px", lineHeight: "18px", color: MUTED }}>
              Lost this email? Find your ticket any time at My booking with your email and booking ID.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default ConfirmationEmail;
