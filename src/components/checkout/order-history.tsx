import { format } from "date-fns";

export function OrderHistory({ history }: { history: { id: string; status: string; createdAt: string | Date; note?: string | null }[] }) {
  return (
    <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5" aria-label="Order history">
      <h2 className="mb-3 font-bold text-brand-navy">Order history</h2>
      {history.length ? <ol className="space-y-3">
        {history.map(entry => <li key={entry.id} className="text-sm break-words">
          <p className="font-medium">{entry.status.replace(/_/g, " ")}</p>
          <p className="text-gray-500">{format(new Date(entry.createdAt), "d MMM yyyy, h:mm a")}</p>
          {entry.note && <p>{entry.note}</p>}
        </li>)}
      </ol> : <p className="text-sm text-gray-500">No status history recorded.</p>}
    </section>
  );
}
