import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/catalogue-api";
import { packageIncludes, eligibleClinic } from "@/lib/blood-test-catalogue";
import { PackageEditor } from "@/components/blood-tests/package-editor";
import { ParticipationEditor } from "@/components/blood-tests/participation-editor";
import { DEFAULT_CATALOGUE_VERSION } from '@/lib/catalogue-readiness';
export const dynamic = "force-dynamic";
export default async function PackageDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const pkg = await prisma.bloodTestPackage.findUnique({
    where: { id },
    include: { ...packageIncludes, clinicLinks: true },
  });
  if (!pkg) notFound();
  const [tests, clinics, bookings] = await Promise.all([
    prisma.labTest.findMany({ orderBy: { name: "asc" } }),
    prisma.partner.findMany({
      where: eligibleClinic,
      orderBy: { name: "asc" },
    }),
    prisma.order.findMany({
      where: { items: { some: { bloodTestPackageId: id } } },
      include: {
        user: { select: { name: true } },
        partner: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return (
    <div className="space-y-6">
      <Link href="/admin/blood-test-packages" className="text-brand-green">
        Back to catalogue
      </Link>
      <h1 className="text-2xl font-bold">{pkg.name}</h1>
      {pkg.catalogueSlot !== null && pkg.defaultCatalogueVersion === DEFAULT_CATALOGUE_VERSION ? (
        <>
          <PackageEditor
            tests={tests}
            definition={{ ...pkg, catalogueSlot: pkg.catalogueSlot }}
          />
          <h2 className="text-xl font-bold">Clinic participation</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {clinics.map((clinic) => (
              <div key={clinic.id} className="rounded-xl border bg-white p-5">
                <h3 className="font-semibold">{clinic.name}</h3>
                <ParticipationEditor
                  packageId={id}
                  clinicId={clinic.id}
                  offer={pkg.clinicLinks.find((l) => l.clinicId === clinic.id)}
                />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="rounded border p-5">
          <p>
            Historical package: retained read-only. Not offered in the official
            catalogue.
          </p>
          <p>{pkg.description}</p>
          <ul>
            {pkg.packageTests.map((t) => (
              <li key={t.id}>{t.labTest.name}</li>
            ))}
          </ul>
        </div>
      )}
      <h2 className="text-xl font-bold">Bookings and payment status</h2>
      {!bookings.length && <p>No bookings yet.</p>}
      {bookings.map((order) => (
        <p key={order.id}>
          <Link className="text-brand-green" href={`/admin/orders/${order.id}`}>
            {order.orderNumber}
          </Link>{" "}
          — {order.user.name} — {order.partner.name} — {order.status} /{" "}
          {order.paymentStatus}
        </p>
      ))}
    </div>
  );
}
