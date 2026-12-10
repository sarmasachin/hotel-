import { applyOwnerOverrides } from "@/lib/owner-menu";
import { resolveRestaurantProfile } from "@/lib/owner-settings";

export type Diet = "veg" | "nonveg" | "egg";

export type MenuItem = {
  id: string;
  name: string;
  category: string;
  diet: Diet;
  price: number;
  detail?: string;
  note?: string;
  image: string;
  soldOut?: boolean;
};

type MenuItemSeed = Omit<MenuItem, "image">;

export type MenuRestaurant = {
  slug: string;
  name: string;
  upiId: string;
  open: boolean;
  table: string | null;
  tableLabel: string;
  categories: string[];
  items: MenuItem[];
};

const categories = ["Thali", "Starters", "Main", "Breads", "Drinks", "Dessert"];

const annapurnaItems: MenuItemSeed[] = [
  {
    id: "veg-thali",
    name: "Veg Thali",
    category: "Thali",
    diet: "veg",
    price: 249,
    detail: "2 sabzi, dal, rice, 3 roti, salad, sweet",
  },
  {
    id: "special-veg-thali",
    name: "Special Veg Thali",
    category: "Thali",
    diet: "veg",
    price: 329,
    detail: "Paneer, dal, rice, 4 roti, raita, sweet",
  },
  {
    id: "egg-thali",
    name: "Egg Thali",
    category: "Thali",
    diet: "egg",
    price: 299,
    detail: "Egg curry, dal, rice, 3 roti, salad",
  },
  {
    id: "nonveg-thali",
    name: "Non-veg Thali",
    category: "Thali",
    diet: "nonveg",
    price: 399,
    detail: "Chicken curry, dal, rice, 3 roti, salad",
  },
  {
    id: "paneer-tikka",
    name: "Paneer Tikka",
    category: "Starters",
    diet: "veg",
    price: 220,
    detail: "Tandoor paneer, mint chutney",
  },
  {
    id: "jain-paneer",
    name: "Jain Paneer Tikka",
    category: "Starters",
    diet: "veg",
    price: 240,
    detail: "Tandoor paneer, mint chutney",
    note: "No onion, no garlic",
  },
  {
    id: "chicken-65",
    name: "Chicken 65",
    category: "Starters",
    diet: "nonveg",
    price: 260,
    detail: "Crispy chicken, curry leaf",
  },
  {
    id: "dal-tadka",
    name: "Dal Tadka",
    category: "Main",
    diet: "veg",
    price: 180,
    detail: "Yellow dal, ghee tadka",
  },
  {
    id: "paneer-butter",
    name: "Paneer Butter Masala",
    category: "Main",
    diet: "veg",
    price: 280,
    detail: "Paneer in tomato gravy",
  },
  {
    id: "egg-curry",
    name: "Egg Curry",
    category: "Main",
    diet: "egg",
    price: 220,
    detail: "2 eggs, onion tomato gravy",
  },
  {
    id: "chicken-curry",
    name: "Chicken Curry",
    category: "Main",
    diet: "nonveg",
    price: 320,
    detail: "Home-style chicken gravy",
  },
  {
    id: "roti",
    name: "Tandoori Roti",
    category: "Breads",
    diet: "veg",
    price: 25,
    detail: "Whole wheat, tandoor",
  },
  {
    id: "butter-naan",
    name: "Butter Naan",
    category: "Breads",
    diet: "veg",
    price: 45,
    detail: "Soft naan, butter",
  },
  {
    id: "lassi",
    name: "Sweet Lassi",
    category: "Drinks",
    diet: "veg",
    price: 80,
    detail: "Chilled yogurt, cardamom",
  },
  {
    id: "chaas",
    name: "Masala Chaas",
    category: "Drinks",
    diet: "veg",
    price: 60,
    detail: "Salted buttermilk, cumin",
  },
  {
    id: "chai",
    name: "Masala Chai",
    category: "Drinks",
    diet: "veg",
    price: 40,
    detail: "Milk tea, ginger",
  },
  {
    id: "gulab-jamun",
    name: "Gulab Jamun",
    category: "Dessert",
    diet: "veg",
    price: 90,
    detail: "2 pieces, warm syrup",
  },
  {
    id: "rasmalai",
    name: "Rasmalai",
    category: "Dessert",
    diet: "veg",
    price: 110,
    detail: "2 pieces, saffron milk",
  },
];

const restaurants: Record<string, { name: string; upiId: string; items: MenuItemSeed[] }> = {
  annapurna: { name: "Annapurna", upiId: "annapurna.demo@upi", items: annapurnaItems },
};

export function formatRupee(amount: number) {
  return `₹${amount}`;
}

export function getDemoRestaurant(slug: string, table?: string): MenuRestaurant | null {
  const found = restaurants[slug];
  if (!found) return null;
  const tableNumber = table?.trim();
  const profile = resolveRestaurantProfile(slug, { name: found.name, upiId: found.upiId });
  const baseItems = found.items.map((item) => ({ ...item, image: `/menu/${item.id}.jpg` }));
  return {
    slug,
    name: profile.name,
    upiId: profile.upiId,
    open: profile.open,
    table: tableNumber || null,
    tableLabel: tableNumber ? `Table ${tableNumber}` : "Your table",
    categories,
    items: applyOwnerOverrides(slug, baseItems),
  };
}
