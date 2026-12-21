import { approvedDefinition, APPROVED_PACKAGES, WORKBOOK_TESTS } from './approved-blood-test-catalogue';

export const DEFAULT_CATALOGUE_VERSION = 'workbook-suggest-2026-12-03-abo-excluded';
type Lab = { id: string; name: string; code: string; isActive: boolean };
export const excludedTest = (name: string) => /\bABO\b/i.test(name) || name.trim().toLowerCase() === WORKBOOK_TESTS[5].toLowerCase();

// Labels describe a package; only existing active, coded, unambiguous labs can fulfil it.
export function resolvePackageTests(labels: string[], labs: Lab[]) {
  const missing: string[] = [];
  const resolved: Lab[] = [];
  for (const label of labels) {
    const matches = labs.filter(l => l.name === label);
    if (excludedTest(label) || matches.length !== 1 || !matches[0].isActive || !matches[0].code.trim()) missing.push(label);
    else resolved.push(matches[0]);
  }
  return { ready: labels.length > 0 && new Set(labels).size === labels.length && missing.length === 0, missing, resolved };
}

export function packageReady(pkg: { definitionTestLabels?: string[]; packageTests: { labTest: Lab }[] }) {
  const labels = pkg.definitionTestLabels ?? [];
  const labs = pkg.packageTests.map(t => t.labTest);
  const state = resolvePackageTests(labels, labs);
  return state.ready && labs.length === labels.length && new Set(labs.map(l => l.id)).size === labels.length;
}

export function defaultPackageDraft(slot: number) {
  const p = approvedDefinition(slot);
  return { catalogueSlot: slot, name: p.name, price: p.price, description: '',
    definitionTestLabels: [...p.labels], defaultCatalogueVersion: DEFAULT_CATALOGUE_VERSION,
    isActive: false, preparationInstructions: '', sampleType: '', turnaroundDays: null,
    packageTests: [] };
}

// Pure view model: GET requests never provision or mutate database rows.
export function defaultCatalogueCards<T extends { catalogueSlot: number | null; defaultCatalogueVersion?: string | null }>(packages: T[]) {
  return APPROVED_PACKAGES.map(p => ({ slot: p.slot, definition:
    packages.find(row => row.catalogueSlot === p.slot && row.defaultCatalogueVersion === DEFAULT_CATALOGUE_VERSION)
      ?? defaultPackageDraft(p.slot) }));
}
