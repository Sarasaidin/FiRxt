export const PARTNER_VIEW_EVENT = "firxt-partner-view-invalidated";
export const PARTNER_VIEW_CHANNEL = "firxt-partner-view";

export function matchesPartnerView(
  expected: { userId: string; partnerId: string | null; status: string | null },
  responseStatus: number,
  body: unknown,
) {
  if (!body || typeof body !== "object") return false;
  const value = body as { userId?: unknown; partner?: { id?: unknown; status?: unknown } };
  if (value.userId !== expected.userId) return false;
  if (expected.partnerId === null) return responseStatus === 404 && !value.partner;
  return responseStatus === 200 && value.partner?.id === expected.partnerId && value.partner?.status === expected.status;
}

// Signals contain no business ID or authorization claim.
export function invalidatePartnerView() {
  window.dispatchEvent(new Event(PARTNER_VIEW_EVENT));
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(PARTNER_VIEW_CHANNEL);
    channel.postMessage("revalidate");
    channel.close();
  }
}

// Voluntary navigation only: listeners may require explicit discard of clinic edits.
// Never used to delay authorization revocation or server enforcement.
export const PARTNER_LEAVE_EVENT = "firxt-partner-before-leave";
export function confirmPartnerLeave() {
  return window.dispatchEvent(new Event(PARTNER_LEAVE_EVENT, { cancelable: true }));
}
