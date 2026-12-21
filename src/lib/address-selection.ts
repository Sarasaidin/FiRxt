export function initialAddressSelection(addresses: { id: string; isDefault: boolean }[], selectedId: string) {
  if (selectedId && addresses.some(address => address.id === selectedId)) return selectedId;
  return addresses.find(address => address.isDefault)?.id ?? "";
}
