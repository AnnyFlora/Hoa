import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { categoryLabel, inCategory, type Category } from "@/lib/site";

const categories: Category[] = [
  { id: "men", name: "Men's Wear", department: "Fashion", parent_id: null, sort_order: 0 },
  { id: "women", name: "Women's Wear", department: "Fashion", parent_id: null, sort_order: 1 },
  { id: "men-joggers", name: "Joggers", department: "Fashion", parent_id: "men", sort_order: 0 },
  { id: "women-joggers", name: "Joggers", department: "Fashion", parent_id: "women", sort_order: 0 },
  { id: "hair", name: "Hair Care", department: "Beauty", parent_id: null, sort_order: 0 },
  { id: "perfumes", name: "Perfumes", department: "Beauty", parent_id: null, sort_order: 1 },
];
describe("Shop category membership", () => {
  it("keeps men's and women's Joggers separate", () => {
    expect(inCategory({ category_id: "men-joggers" }, "men", categories)).toBe(true);
    expect(inCategory({ category_id: "women-joggers" }, "men", categories)).toBe(false);
  });
  it("keeps products in a category after its owner renames it", () => {
    const renamed = categories.map((c) => c.id === "men-joggers" ? { ...c, name: "Lounge Joggers" } : c);
    expect(inCategory({ category_id: "men-joggers" }, "men-joggers", renamed)).toBe(true);
    expect(categoryLabel("men-joggers", renamed)).toBe("Men's Wear · Lounge Joggers");
  });
  it("supports Hair Care as a flat category", () => {
    expect(inCategory({ category_id: "hair" }, "hair", categories)).toBe(true);
    expect(inCategory({ category_id: "perfumes" }, "hair", categories)).toBe(false);
  });
  it("supports Perfumes as a flat category", () => {
    expect(inCategory({ category_id: "perfumes" }, "perfumes", categories)).toBe(true);
    expect(inCategory({ category_id: "hair" }, "perfumes", categories)).toBe(false);
  });
});