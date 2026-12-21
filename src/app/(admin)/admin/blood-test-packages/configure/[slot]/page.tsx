import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/catalogue-api";
import { PackageEditor } from "@/components/blood-tests/package-editor";
import { defaultPackageDraft } from '@/lib/catalogue-readiness';
export const dynamic = "force-dynamic";
export default async function Configure({
  params,
}: {
  params: Promise<{ slot: string }>;
}) {
  await requireAdmin();
  const slot = Number((await params).slot);
  if (![1, 2, 3, 4].includes(slot)) notFound();
  const tests = await prisma.labTest.findMany({ orderBy: { name: "asc" } });
  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Configure official package {slot}</h1>
      <PackageEditor
        tests={tests}
        definition={defaultPackageDraft(slot)}
      />
    </div>
  );
}
