import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { getContent } from "@/lib/services/settings";

/** Site chrome for public ticket pages that live outside the (site) route group. */
export async function PublicShell({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  return (
    <>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter content={content} />
    </>
  );
}
