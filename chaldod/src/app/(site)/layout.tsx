import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { getContent } from "@/lib/services/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  return (
    <>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter content={content} />
    </>
  );
}
