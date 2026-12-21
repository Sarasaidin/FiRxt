import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  availableCatalogue,
  eligibleClinic,
  packageIncludes,
} from "@/lib/blood-test-catalogue";
import { formatCurrency } from "@/lib/utils";
import { packageReady } from '@/lib/catalogue-readiness';
export const dynamic = "force-dynamic";
export const metadata = { title: "Blood Test Packages | FiRxt" };
export default async function BloodTestsPage() {
  const packages = await prisma.bloodTestPackage.findMany({
    where: availableCatalogue,
    orderBy: { catalogueSlot: "asc" },
    include: {
      ...packageIncludes,
      clinicLinks: {
        where: { isAvailable: true, clinic: eligibleClinic },
        select: { id: true },
      },
    },
  });
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <p className="text-sm font-medium uppercase tracking-wide text-brand-green">
        1. Choose a package · 2. Choose a clinic · 3. Confirm booking
      </p>
      <h1 className="mt-3 text-3xl font-bold text-brand-navy">
        Blood test packages
      </h1>
      <p className="mt-3 max-w-2xl text-gray-600">
        Explore the official FiRxt packages, then choose an approved clinic. The
        same official package price applies at every participating clinic.
      </p>
      {!packages.length && (
        <div className="mt-8 rounded-xl border bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">
            Packages are not available yet
          </h2>
          <p className="mt-2 text-gray-600">
            Please check again once the official catalogue is available.
          </p>
        </div>
      )}
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {packages.map((pkg) => (
          <article
            key={pkg.id}
            className="flex flex-col rounded-xl border bg-white p-6 shadow-sm"
          >
            <h2 className="text-xl font-bold text-brand-navy">{pkg.name}</h2>
            <p className="my-3 text-sm text-gray-600">{pkg.description}</p>
            <h3 className="font-semibold">Included tests</h3>
            <ul className="my-3 list-inside list-disc text-sm">
              {pkg.definitionTestLabels.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
            <p className="text-sm">{pkg.preparationInstructions}</p>
            {pkg.sampleType && (
              <p className="mt-2 text-sm">Sample: {pkg.sampleType}</p>
            )}
            {pkg.turnaroundDays && (
              <p className="text-sm">Results: {pkg.turnaroundDays} day(s)</p>
            )}
            <div className="mt-auto pt-5">
              <p className="text-2xl font-bold text-brand-green">
                {formatCurrency(pkg.price)}
              </p>
              <p className="my-2 text-sm text-gray-500">
                {pkg.clinicLinks.length} participating clinic(s)
              </p>
              {!packageReady(pkg) ? <p>Awaiting laboratory verification — booking unavailable.</p> : pkg.clinicLinks.length ? (
                <Link
                  className="block rounded-lg bg-brand-green px-4 py-2 text-center font-medium text-white"
                  href={`/blood-tests/${pkg.id}/clinics`}
                >
                  Choose clinic
                </Link>
              ) : (
                <p className="text-sm text-gray-500">
                  No clinics available at present
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
