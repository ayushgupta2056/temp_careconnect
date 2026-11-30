import { dateParts, formatEventTime } from "@/lib/utils";

export type BibCardProps = {
  code: string;
  qrSrc: string;
  eventTitle: string;
  startsAt: Date;
  venue: string;
  leadName: string;
  quantity: number;
};

function Meta({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

/** On-screen race bib: the ticket people screenshot and show at check-in. Editorial, black/white + one blue accent. */
export function BibCard(p: BibCardProps) {
  const d = dateParts(p.startsAt);
  return (
    <article aria-label={`Ticket ${p.code}`} className="brutal relative overflow-hidden bg-card text-card-foreground">
      <div className="flex items-center justify-between gap-3 bg-ink px-5 py-3 text-paper sm:px-8">
        <span className="font-display text-2xl tracking-[0.08em]">CHAL DOD</span>
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-paper/80">Official race bib</span>
      </div>
      <div className="h-1.5 bg-volt" aria-hidden />

      <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8">
        <h2 className="text-[clamp(2.6rem,12vw,4.25rem)] uppercase leading-[0.86]">{p.eventTitle}</h2>

        <div className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-4 border-y-2 border-border py-4">
          <Meta label="Date">
            <p className="font-display text-3xl leading-none">
              {d.day} {d.month}
            </p>
            <p className="text-sm font-semibold text-muted-foreground">
              {d.weekday} {d.year}
            </p>
          </Meta>
          <Meta label="Flag-off">
            <p className="font-display text-3xl leading-none">{formatEventTime(p.startsAt)}</p>
            <p className="text-sm font-semibold text-muted-foreground">IST</p>
          </Meta>
          <Meta label="Venue" className="col-span-2">
            <p className="font-semibold leading-snug">{p.venue}</p>
          </Meta>
        </div>

        <div className="mt-6 grid items-center gap-6 sm:grid-cols-[auto_1fr]">
          <div className="mx-auto w-full max-w-[17rem] rounded-md border-2 border-ink bg-white p-2 sm:mx-0 sm:w-60">
            {/* eslint-disable-next-line @next/next/no-img-element -- server-generated data URL */}
            <img src={p.qrSrc} alt={`Check-in QR code for booking ${p.code}`} width={512} height={512} className="block aspect-square w-full [image-rendering:pixelated]" />
          </div>
          <div className="space-y-4 text-center sm:text-left">
            <Meta label="Booking ID">
              <p className="font-display text-5xl leading-none tracking-[0.08em] sm:text-6xl">{p.code}</p>
            </Meta>
            <div className="grid grid-cols-2 gap-4 text-left">
              <Meta label="Lead runner">
                <p className="text-lg font-bold leading-tight">{p.leadName}</p>
              </Meta>
              <Meta label="Group">
                <p className="font-display text-3xl leading-none">
                  {p.quantity} {p.quantity === 1 ? "runner" : "runners"}
                </p>
              </Meta>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t-2 border-dashed border-border px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground sm:px-8">
        <span>One QR checks in your whole group</span>
        <span>@chal.dod</span>
      </div>
    </article>
  );
}
