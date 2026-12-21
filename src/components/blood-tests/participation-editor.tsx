"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
export function ParticipationEditor({
  packageId,
  clinicId,
  offer,
}: {
  packageId: string;
  clinicId?: string;
  offer?: {
    isAvailable: boolean;
  };
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(
        clinicId
          ? `/api/admin/blood-test-packages/${packageId}/clinics`
          : `/api/clinic/blood-test-packages/${packageId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(clinicId ? { clinicId } : {}),
            isAvailable: form.get("isAvailable") === "on",
          }),
        },
      );
      const json = await res.json();
      setMessage(res.ok ? "Availability saved" : json.error);
      if (res.ok) router.refresh();
    } catch {
      setMessage("Unable to update availability");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} className="mt-4 space-y-3 text-sm">
      <label className="block">
        <input
          type="checkbox"
          name="isAvailable"
          defaultChecked={offer?.isAvailable ?? false}
          className="mr-2"
        />
        Clinic offers this package
      </label>
      <Button type="submit" loading={saving}>
        Save participation
      </Button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
