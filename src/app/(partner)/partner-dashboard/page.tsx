export const dynamic = "force-dynamic";

import { getPartnerContext } from "@/lib/active-partner";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ShoppingBag, DollarSign } from "lucide-react";
import { Appointments } from "@/components/clinic/appointments";

export const metadata = { title: "Partner Dashboard" };

export default async function PartnerDashboardPage() {
  const partnerContext = await getPartnerContext();
  const activePartner = partnerContext?.activePartner;

  if (!activePartner || activePartner.status !== "APPROVED") {
    redirect("/");
  }

  const partnerId = activePartner.id;
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const orders30d = await prisma.order.findMany({
      where: {
        partnerId,
        createdAt: { gte: since30d },
        paymentStatus: "PAID",
      },
      select: {
        total: true,
        status: true,
        createdAt: true,
      },
    });

  const revenue30d = orders30d.reduce((sum, order) => sum + order.total, 0);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-brand-navy">
        Welcome, {activePartner.name}
      </h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            label: "Revenue (30d)",
            value: formatCurrency(revenue30d),
            icon: DollarSign,
            color: "text-brand-green",
            href: "/partner-dashboard/orders",
            hint: "View paid orders",
          },
          {
            label: "Orders (30d)",
            value: orders30d.length,
            icon: ShoppingBag,
            color: "text-brand-navy",
            href: "/partner-dashboard/orders",
            hint: "View all orders",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;

          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              aria-label={`${kpi.label}: ${kpi.hint}`}
            >
              <Card className="h-full cursor-pointer p-5 transition-all hover:-translate-y-0.5 hover:border-brand-green/40 hover:shadow-md">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm text-gray-500">{kpi.label}</p>
                    <p className="mt-2 text-2xl font-bold text-brand-navy">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-xs font-medium text-brand-green">
                      {kpi.hint} &rarr;
                    </p>
                  </div>

                  <Icon className={`h-6 w-6 ${kpi.color}`} />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {activePartner.type === "CLINIC" ? <Appointments /> : <section className="my-6"><h2 className="text-lg font-bold">Blood Test Appointments</h2><p>Select an approved clinic to view appointments.</p></section>}
      {/* Quick Actions */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-brand-navy">
          Quick Actions
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              href: "/partner-dashboard/products/new",
              label: "Add Product",
              desc: "List a new health product",
            },
            {
              href: "/partner-dashboard/services/new",
              label: "Add Service",
              desc: "List a new healthcare service",
            },
            {
              href: "/partner-dashboard/storefront",
              label: "Edit Storefront",
              desc: "Update your business profile",
            },
          ].map((action) => (
            <Link
              key={action.href}
              href={action.href}
              aria-label={action.label}
            >
              <Card className="group h-full cursor-pointer border-dashed p-5 transition-all hover:-translate-y-0.5 hover:border-brand-green hover:bg-brand-green/5 hover:shadow-md">
                <p className="text-base font-semibold text-brand-navy group-hover:text-brand-green">
                  + {action.label}
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  {action.desc}
                </p>

                <p className="mt-3 text-xs font-medium text-brand-green">
                  Click here to continue &rarr;
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </div>


    </div>
  );
}
