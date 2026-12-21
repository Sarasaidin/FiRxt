import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { availableCatalogue, eligibleClinic, packageIncludes } from "@/lib/blood-test-catalogue";
import { packageReady } from '@/lib/catalogue-readiness';
import { formatCurrency } from "@/lib/utils";
export const dynamic = "force-dynamic";
export default async function Clinics({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pkg = await prisma.bloodTestPackage.findFirst({
    where: { id, ...availableCatalogue },
    include: {
      ...packageIncludes,
      clinicLinks: {
        where: { isAvailable: true, clinic: eligibleClinic },
        include: { clinic: true },
        orderBy: { clinic: { name: "asc" } },
      },
    },
  });
  if (!pkg || !packageReady(pkg)) notFound();
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <Link href="/blood-tests" className="text-brand-green">
        Back to packages
      </Link>
      <h1 className="text-3xl font-bold text-brand-navy">Choose a clinic</h1>
      <p>
        {pkg.name} · <strong>{formatCurrency(pkg.price)}</strong>
      </p>
      {!pkg.clinicLinks.length && (
        <p>No approved clinics currently offer this package.</p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {pkg.clinicLinks.map((offer) => (
          <article key={offer.id} className="rounded-xl border bg-white p-6">
            <h2 className="text-xl font-semibold">{offer.clinic.name}</h2>
            <p className="my-2 text-sm text-gray-600">
              {[
                offer.clinic.addressLine1,
                offer.clinic.addressLine2,
                offer.clinic.city,
                offer.clinic.state,
                offer.clinic.postcode,
                offer.clinic.country,
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p>{offer.clinic.phone}</p>
            <p>{offer.clinic.email}</p>
            <p className="mt-3 text-sm">{offer.appointmentInformation}</p>
            <p className="mt-2 text-sm">{offer.collectionInstructions}</p>
            <p className="my-4 font-bold text-brand-green">
              {formatCurrency(pkg.price)}
            </p>
            <Link
              className="inline-block rounded-lg bg-brand-green px-4 py-2 text-white"
              href={`/blood-tests/${id}/confirm?clinic=${offer.clinicId}`}
            >
              Select clinic
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
