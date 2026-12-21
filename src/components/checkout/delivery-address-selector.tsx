"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initialAddressSelection } from "@/lib/address-selection";

type Address = {
  id: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postcode: string;
  country: string;
  isDefault: boolean;
};
const fields = [
  ["line1", "Address Line 1", true],
  ["line2", "Address Line 2", false],
  ["city", "City", true],
  ["state", "State", true],
  ["postcode", "Postcode", true],
  ["country", "Country", true],
] as const;

export function DeliveryAddressSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Address | null>(null);
  const selection = useRef({ value, onChange });
  selection.current = { value, onChange };
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch("/api/addresses", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Unable to load addresses.");
        setAddresses(data.addresses);
        const selected = initialAddressSelection(data.addresses, selection.current.value);
        if (selected !== selection.current.value) selection.current.onChange(selected);
        setAdding(data.addresses.length === 0);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError("");
    try {
      const res = await fetch(editing ? `/api/addresses/${editing.id}` : "/api/addresses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Unable to save address.");
      setAddresses((previous) => editing ? previous.map(address => address.id === editing.id ? result.address : address) : [...previous, result.address]);
      onChange(result.address.id);
      setAdding(false);
      setEditing(null);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to save address.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function makeDefault() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/addresses/${value}`, { method: "PATCH",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isDefault: true }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Unable to update default address.");
      setAddresses(previous => previous.map(address => ({ ...address, isDefault: address.id === data.address.id })));
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to update default address."); }
    finally { setSaving(false); }
  }

  return (
    <section className="mb-5 space-y-3" aria-label="Delivery address">
      <h3 className="font-semibold">Delivery address</h3>
      {loading ? (
        <p role="status">Loading addresses...</p>
      ) : (
        <>
          {addresses.length > 0 ? (
            <label className="block text-sm">
              Saved address
              <select
                className="mt-1 w-full rounded border p-2"
                value={value}
                onChange={(event) => onChange(event.target.value)}
              >
                <option value="">Select a delivery address</option>
                {addresses.map((address) => (
                  <option key={address.id} value={address.id}>
                    {[
                      address.line1,
                      address.line2,
                      address.city,
                      address.state,
                      address.postcode,
                      address.country,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    {address.isDefault ? " (default)" : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="text-sm">
              No saved addresses. Add your delivery address below.
            </p>
          )}
          {!adding && (
            <Button
              type="button"
              variant="outline"
              onClick={() => { setEditing(null); setAdding(true); }}
            >
              Add address
            </Button>
          )}
          {!adding && value && addresses.some(address => address.id === value) && <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={() => {
              setEditing(addresses.find(address => address.id === value)!); setAdding(true);
            }}>Edit selected address</Button>
            <Button type="button" variant="outline" disabled={saving || addresses.find(address => address.id === value)?.isDefault} onClick={makeDefault}>
              Set as default
            </Button>
            <p className="text-xs text-gray-600">Selecting an address for checkout does not change your saved default.</p>
          </div>}
          {adding && (
            <form key={editing?.id ?? "new"} onSubmit={save} className="space-y-3">
              {fields.map(([name, label, required]) => (
                <Input
                  key={name}
                  id={`delivery-${name}`}
                  name={name}
                  label={`${label}${required ? " *" : " (optional)"}`}
                  required={required}
                  maxLength={200}
                  defaultValue={editing?.[name] ?? ""}
                />
              ))}
              <Button type="submit" loading={saving} disabled={saving}>
                {editing ? "Save address changes" : "Save and select address"}
              </Button>
              {addresses.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setAdding(false); setEditing(null); }}
                >
                  Cancel
                </Button>
              )}
            </form>
          )}
        </>
      )}
      {error && (
        <div role="alert">
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            className="underline"
            onClick={() => setReload((value) => value + 1)}
          >
            Reload addresses
          </button>
        </div>
      )}
    </section>
  );
}
