import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShareView } from "@/components/project-work/public-share-view";

export const metadata: Metadata = {
  title: "Project progress · SyncFlow",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function Content({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicShareView token={token} />;
}

export default function Page(props: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<p className="p-10 text-secondary">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}
