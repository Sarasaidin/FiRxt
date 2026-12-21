"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ABO_DECISION, ABO_BLOCK_MESSAGE, WORKBOOK_TESTS } from "@/lib/approved-blood-test-catalogue";
import { excludedTest, resolvePackageTests } from '@/lib/catalogue-readiness';
type Definition = {
  id?: string;
  catalogueSlot: number;
  name: string;
  description: string | null;
  price: number;
  preparationInstructions: string | null;
  sampleType: string | null;
  turnaroundDays: number | null;
  isActive: boolean;
  packageTests: { labTestId: string }[];
  definitionTestLabels?: string[];
};
export function PackageEditor({
  definition,
  tests,
}: {
  definition: Definition;
  tests: { id: string; name: string; isActive: boolean; code: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const labels = [...new Set([...Object.values(WORKBOOK_TESTS), ...tests.map(t => t.name), ...(definition.definitionTestLabels ?? [])])].filter(name => !excludedTest(name));
  const readiness = resolvePackageTests(definition.definitionTestLabels ?? [], tests);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!definition.id) {
      setError('System provisioning is required before editing this package.');
      return;
    }
    setSaving(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const data = {
      catalogueSlot: definition.catalogueSlot,
      name: form.get("name"),
      description: form.get("description"),
      price: Math.round(Number(form.get("price")) * 100),
      isActive: form.get("isActive") === "on",
      preparationInstructions: form.get("preparationInstructions"),
      sampleType: form.get("sampleType"),
      turnaroundDays: form.get("turnaroundDays")
        ? Number(form.get("turnaroundDays"))
        : null,
      testLabels: form.getAll("testLabels"),
    };
    try {
      const res = await fetch(
        `/api/admin/blood-test-packages/${definition.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      );
      const json = await res.json();
      if (!res.ok) {
        setError(
          json.details?.map((d: { message: string }) => d.message).join("; ") ||
            json.error,
        );
        return;
      }
      router.push(`/admin/blood-test-packages/${json.package.id}`);
      router.refresh();
    } catch {
      setError("Unable to save package");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4 rounded-xl border bg-white p-6">
      <p className="text-sm text-gray-600">
        Official package {definition.catalogueSlot}. Prices are in MYR. Save unfinished packages as inactive.
      </p>
      <p role="status">{readiness.ready ? 'Laboratory definitions verified.' : `Awaiting laboratory verification: ${readiness.missing.join(', ') || 'select tests'}.`}</p>
      {!definition.id && <p role="status">System defaults are prefilled. Saving becomes available after the separately approved system provisioning; no manual package creation is required.</p>}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <Input
        name="name"
        label="Package name *"
        defaultValue={definition.name}
        required
        minLength={2}
        maxLength={120}
      />
      <label className="block text-sm">
        Description
        <textarea
          name="description"
          className="mt-1 w-full rounded border p-2"
          defaultValue={definition.description ?? ""}
          maxLength={5000}
        />
      </label>
      <Input
        name="price"
        label="Official price (MYR) *"
        type="number"
        step="0.01"
        min="0.01"
        defaultValue={definition.price ? definition.price / 100 : ""}
        required
      />
      <fieldset className="rounded border p-3">
        <legend>Included laboratory tests *</legend>
        {labels.map((label) => (
          <label key={label} className="block py-1 text-sm">
            <input
              type="checkbox"
              name="testLabels"
              value={label}
              defaultChecked={definition.definitionTestLabels?.includes(label) ?? false}
              className="mr-2"
            />
            {label}
            {!resolvePackageTests([label], tests).ready && ' (awaiting verification)'}
          </label>
        ))}
        {!tests.length && (
          <p>
            Package definitions remain editable. Laboratory verification is required before activation.
          </p>
        )}
      </fieldset>
      <Input
        name="sampleType"
        label="Sample type"
        defaultValue={definition.sampleType ?? ""}
      />
      <Input
        name="turnaroundDays"
        label="Turnaround (days)"
        type="number"
        min={1}
        max={365}
        defaultValue={definition.turnaroundDays ?? ""}
      />
      <label className="block text-sm">
        Preparation instructions
        <textarea
          name="preparationInstructions"
          className="mt-1 w-full rounded border p-2"
          defaultValue={definition.preparationInstructions ?? ""}
        />
      </label>
      <label className="block">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={definition.isActive}
          className="mr-2"
        />
        Available to customers
      </label>
      {!ABO_DECISION && <p role="status">{ABO_BLOCK_MESSAGE}</p>}
      <Button type="submit" loading={saving} disabled={!ABO_DECISION || !definition.id}>
        Save official package
      </Button>
    </form>
  );
}
