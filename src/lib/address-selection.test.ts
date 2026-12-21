import { expect, it } from "vitest";
import { initialAddressSelection } from "./address-selection";
const addresses = [{ id: "default", isDefault: true }, { id: "override", isDefault: false }];
it("preselects the saved default", () => expect(initialAddressSelection(addresses, "")).toBe("default"));
it("preserves an order-specific override without changing the saved default", () => {
  expect(initialAddressSelection(addresses, "override")).toBe("override");
  expect(addresses[0].isDefault).toBe(true);
  expect(addresses[1].isDefault).toBe(false);
});
it("does not select an absent or foreign ID", () => expect(initialAddressSelection(addresses, "foreign")).toBe("default"));
it("leaves selection empty without a default", () => expect(initialAddressSelection([{ id: "other", isDefault: false }], "")).toBe(""));
it("handles no saved addresses", () => expect(initialAddressSelection([], "stale")).toBe(""));
