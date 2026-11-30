import { PublicShell } from "@/components/ticket/public-shell";

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
