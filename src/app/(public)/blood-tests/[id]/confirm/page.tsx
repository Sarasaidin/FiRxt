import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  availableCatalogue,
  eligibleClinic,
  packageIncludes,
} from "@/lib/blood-test-catalogue";
import { formatCurrency } from "@/lib/utils";
import { BookingPaymentButton } from "@/components/blood-tests/booking-payment-button";
import { packageReady } from '@/lib/catalogue-readiness';
export const dynamic = "force-dynamic";
export default async function Confirm({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ clinic?: string }>;
}) {
  const { id } = await params;
  const { clinic } = await searchParams;
  if (!clinic) notFound();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    redirect(
      `/login?callbackUrl=${encodeURIComponent(`/blood-tests/${id}/confirm?clinic=${clinic}`)}`,
    );
  if (session.user.role !== "CUSTOMER")
    return (
      <div className="p-10">
        Please sign in with a customer account to book a blood test.
      </div>
    );
  const offer = await prisma.clinicPackage.findFirst({
    where: {
      packageId: id,
      clinicId: clinic,
      isAvailable: true,
      clinic: eligibleClinic,
      package: availableCatalogue,
    },
    include: { clinic: true, package: { include: packageIncludes } },
  });
  if (!offer || !packageReady(offer.package)) notFound();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { name: true, email: true, phone: true },
  });
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <Link href={`/blood-tests/${id}/clinics`} className="text-brand-green">
        Back to clinics
      </Link>
      <h1 className="text-3xl font-bold text-brand-navy">
        Confirm your booking
      </h1>
      <section className="space-y-3 rounded-xl border bg-white p-6">
        <h2 className="text-xl font-semibold">{offer.package.name}</h2>
        <p>{offer.package.description}</p>
        <ul className="list-inside list-disc">
          {offer.package.packageTests.map((t) => (
            <li key={t.id}>{t.labTest.name}</li>
          ))}
        </ul>
        <p>{offer.package.preparationInstructions}</p>
        <hr />
        <h2 className="font-semibold">{offer.clinic.name}</h2>
        <p>
          {offer.clinic.addressLine1}, {offer.clinic.city}, {offer.clinic.state}
        </p>
        <p>{offer.clinic.phone}</p>
        <p>{offer.appointmentInformation}</p>
        <p>{offer.collectionInstructions}</p>
        <hr />
        <h2 className="font-semibold">Customer information</h2>
        <p>{user.name}</p>
        <p>{user.email}</p>
        <p>{user.phone}</p>
        <p className="text-xl font-bold text-brand-green">
          Total: {formatCurrency(offer.package.price)}
        </p>
      </section>
      <BookingPaymentButton packageId={id} clinicId={clinic} />
    </div>
  );
}
