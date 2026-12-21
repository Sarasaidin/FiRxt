import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireClinic } from "@/lib/catalogue-api";
import { officialCatalogue, packageIncludes } from "@/lib/blood-test-catalogue";
import { ParticipationEditor } from "@/components/blood-tests/participation-editor";
import { formatCurrency } from "@/lib/utils";
export const dynamic = "force-dynamic";
export default async function ParticipationPage() {
  const clinic = await requireClinic().catch(() => null);
  if (!clinic) redirect("/partner-dashboard");
  const packages = await prisma.bloodTestPackage.findMany({
    where: officialCatalogue,
    orderBy: { catalogueSlot: "asc" },
    include: {
      ...packageIncludes,
      clinicLinks: { where: { clinicId: clinic.id } },
    },
  });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Blood test participation</h1>
      <p>
        Choose which official packages your clinic offers. Package contents and
        prices are managed by FiRxt.
      </p>
      <Link className="text-brand-green" href="/partner-dashboard/orders">
        View clinic bookings
      </Link>
      {!packages.length && (
        <p className="rounded-xl border bg-white p-6">
          The official packages are awaiting configuration.
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {packages.map((pkg) => (
          <div key={pkg.id} className="rounded-xl border bg-white p-6">
            <h2 className="text-xl font-bold">{pkg.name}</h2>
            <p className="my-2">{pkg.description}</p>
            <p className="font-semibold text-brand-green">
              {formatCurrency(pkg.price)} ·{" "}
              {pkg.isActive ? "Active" : "Currently unavailable"}
            </p>
            <ul className="my-3 list-inside list-disc text-sm">
              {pkg.definitionTestLabels.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
            <ParticipationEditor
              packageId={pkg.id}
              offer={pkg.clinicLinks[0]}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
