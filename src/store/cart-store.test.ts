import { beforeEach, expect, it } from "vitest";
import { useCartStore, type CartItem } from "./cart-store";
const product: CartItem = {
  id: "item",
  type: "PHYSICAL",
  name: "Fixture",
  price: 100,
  quantity: 1,
  partnerId: "p",
  partnerName: "Fixture",
  partnerSlug: "fixture",
};
beforeEach(() => useCartStore.setState({ items: [] }));
it("merges identical products and calculates quantity and subtotal", () => {
  useCartStore.getState().addItem(product);
  useCartStore.getState().addItem({ ...product, quantity: 2 });
  expect(useCartStore.getState().items).toHaveLength(1);
  expect(useCartStore.getState().itemCount()).toBe(3);
  expect(useCartStore.getState().subtotal()).toBe(300);
});
it("keeps product and service identifiers distinct", () => {
  useCartStore.getState().addItem(product);
  useCartStore.getState().addItem({ ...product, type: "SERVICE" });
  useCartStore.getState().removeItem("item", "PHYSICAL");
  expect(useCartStore.getState().items.map((item) => item.type)).toEqual([
    "SERVICE",
  ]);
});
it("updates quantities and removes zero-quantity items", () => {
  useCartStore.getState().addItem(product);
  useCartStore.getState().updateQuantity("item", "PHYSICAL", 4);
  expect(useCartStore.getState().subtotal()).toBe(400);
  useCartStore.getState().updateQuantity("item", "PHYSICAL", 0);
  expect(useCartStore.getState().items).toEqual([]);
});
