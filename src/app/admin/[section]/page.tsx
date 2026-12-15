import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isValidAdminSlug, VALID_ADMIN_SLUGS } from "@/lib/routes";

export function generateStaticParams() {
  return VALID_ADMIN_SLUGS.map((section) => ({ section }));
}

async function ValidateAdminSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isValidAdminSlug(section)) {
    notFound();
  }
  return null;
}

export default function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ValidateAdminSection params={params} />
    </Suspense>
  );
}
