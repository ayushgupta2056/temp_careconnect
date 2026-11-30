import { PublicShell } from "@/components/ticket/public-shell";

export default function MyBookingLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
