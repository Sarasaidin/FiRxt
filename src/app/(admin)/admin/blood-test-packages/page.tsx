import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/catalogue-api";
import { formatCurrency } from "@/lib/utils";
import { APPROVED_PACKAGES, ABO_DECISION, ABO_BLOCK_MESSAGE } from "@/lib/approved-blood-test-catalogue";
import { DEFAULT_CATALOGUE_VERSION } from '@/lib/catalogue-readiness';
export const dynamic = "force-dynamic";
export default async function OfficialCataloguePage() {
  await requireAdmin();
  const packages = await prisma.bloodTestPackage.findMany({
    orderBy: { createdAt: "asc" },
  });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-navy">
        Official blood test catalogue
      </h1>
      <p>
        Configure the four approved package definitions. Only administrators
        control their contents and prices.
      </p>
      {!ABO_DECISION && <p role="status">{ABO_BLOCK_MESSAGE}</p>}
      <p>Preserve the existing test package as history before configuring these approved definitions. Clinic participation is not transferred.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {APPROVED_PACKAGES.map(({ slot, name, price }) => {
          const pkg = packages.find((p) => p.catalogueSlot === slot && p.defaultCatalogueVersion === DEFAULT_CATALOGUE_VERSION);
          return (
            <div key={slot} className="rounded-xl border bg-white p-6">
              <p className="text-sm text-gray-500">Official package {slot}</p>
              <p>Workbook default: {name} — {formatCurrency(price)}</p>
              <h2 className="mt-2 text-lg font-semibold">
                {pkg?.name ?? name}
              </h2>
              <p className="my-3">
                {pkg
                  ? `${formatCurrency(pkg.price)} · ${pkg.isActive ? "Active" : "Inactive"}`
                  : "System default — awaiting provisioning and laboratory verification."}
              </p>
              <Link
                className="font-medium text-brand-green"
                href={
                  pkg
                    ? `/admin/blood-test-packages/${pkg.id}`
                    : `/admin/blood-test-packages/configure/${slot}`
                }
              >
                {pkg
                  ? "Manage package, clinics and bookings"
                  : "View prefilled default"}
              </Link>
            </div>
          );
        })}
      </div>
      <h2 className="text-lg font-semibold">Historical packages</h2>
      <p className="text-sm text-gray-500">
        Retained for audit and historical orders; excluded from the official
        catalogue.
      </p>
      {packages
        .filter((p) => p.defaultCatalogueVersion !== DEFAULT_CATALOGUE_VERSION)
        .map((p) => (
          <p key={p.id}>
            <Link
              href={`/admin/blood-test-packages/${p.id}`}
              className="text-brand-green"
            >
              {p.name}
            </Link>
          </p>
        ))}
    </div>
  );
}
