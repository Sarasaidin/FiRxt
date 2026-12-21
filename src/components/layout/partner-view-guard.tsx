"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { matchesPartnerView, PARTNER_VIEW_CHANNEL, PARTNER_VIEW_EVENT } from "@/lib/partner-view";

export function PartnerViewGuard({ userId, partnerId, status, children }: {
  userId: string; partnerId: string | null; status: string | null; children: ReactNode;
}) {
  const router = useRouter(), pathname = usePathname();
  const identity = `${userId}:${partnerId}:${status}:${pathname}`;
  const [verified, setVerified] = useState<string | null>(null);
  useEffect(() => {
    let stopped = false, generation = 0;
    let controller: AbortController | undefined;
    async function check(hide: boolean) {
      const current = ++generation;
      controller?.abort(); controller = new AbortController();
      if (hide) setVerified(null);
      try {
        const response = await fetch("/api/partner/active", { cache: "no-store", signal: controller.signal });
        const body: unknown = await response.json();
        if (stopped || current !== generation) return;
        if (matchesPartnerView({ userId, partnerId, status }, response.status, body)) setVerified(identity);
        else { setVerified(null); router.refresh(); }
      } catch {
        if (!stopped && current === generation) setVerified(null);
      }
    }
    const revalidate = () => { void check(true); };
    const visibility = () => {
      if (document.visibilityState === "hidden") { ++generation; controller?.abort(); setVerified(null); }
      else revalidate();
    };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(PARTNER_VIEW_CHANNEL) : null;
    if (channel) channel.onmessage = revalidate;
    window.addEventListener(PARTNER_VIEW_EVENT, revalidate);
    window.addEventListener("focus", revalidate);
    window.addEventListener("pageshow", revalidate);
    window.addEventListener("popstate", revalidate);
    document.addEventListener("visibilitychange", visibility);
    // Revocation can happen in another session, without a browser event here.
    const interval = window.setInterval(() => { void check(false); }, 5000);
    revalidate();
    return () => {
      stopped = true; ++generation; controller?.abort(); channel?.close(); clearInterval(interval);
      window.removeEventListener(PARTNER_VIEW_EVENT, revalidate);
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("pageshow", revalidate);
      window.removeEventListener("popstate", revalidate);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [userId, partnerId, status, identity, router]);
  return verified === identity ? children : <p role="status" className="p-8 text-gray-600">Checking business access…</p>;
}
