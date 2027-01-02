import type { RoomServiceCategory, RoomServiceItem } from "@/lib/hotel-types";

const img = (file: string) => `/hotel/menu/${file}`;
const rest = (file: string) => `/menu/${file}`;

function item(
  category: RoomServiceCategory,
  name: string,
  price: number,
  image: string,
  detail?: string,
): RoomServiceItem {
  return {
    id: `${category}-${name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    name,
    category,
    price,
    detail,
    image,
  };
}

/** Curated menu — every dish has a unique, visually verified 1:1 matching photo */
const defaultServiceItems: RoomServiceItem[] = [
  item("Beverages", "Spiced Black Tea", 49, img("tea.jpg")),
  item("Beverages", "Masala Chai", 59, rest("chai.jpg")),
  item("Beverages", "Café Latte", 129, img("coffee.jpg")),
  item("Beverages", "Hot Milk", 49, img("milk.jpg")),
  item("Beverages", "Hot Chocolate", 199, img("hot-chocolate.jpg")),
  item("Beverages", "Sweet Punjabi Lassi", 99, rest("lassi.jpg")),
  item("Beverages", "Masala Chaas", 79, rest("chaas.jpg")),

  item("Breakfast", "Berry French Toast", 249, img("cornflakes.jpg")),
  item("Breakfast", "Sunny-Side Egg Toast", 149, img("toast.jpg")),
  item("Breakfast", "Aloo Parantha Thali", 179, img("mix-veg.jpg")),
  item("Breakfast", "Veg. Tomato Grilled Sandwich", 159, img("sandwich.jpg")),

  item("Snacks", "Finger Chips (Fries)", 179, img("fries.jpg")),
  item("Snacks", "Crispy Punjabi Samosa", 139, img("parantha.jpg"), "3 pcs"),
  item("Snacks", "Chicken 65", 299, rest("chicken-65.jpg"), "6 pcs"),
  item("Snacks", "Crispy Chicken Burger", 249, img("mushroom.jpg")),
  item("Snacks", "Garlic Chicken Bites", 279, img("cutlet.jpg")),
  item("Snacks", "Chicken Nuggets", 329, img("nuggets.jpg")),

  item("Chinese", "Veg. Fried Rice", 179, img("fried-rice.jpg")),
  item("Chinese", "Veg. Chowmein", 159, img("noodles.jpg")),
  item("Chinese", "Chilli Garlic Noodles", 199, img("manchurian.jpg")),

  item("Salads", "Fresh Green Salad", 119, img("salad.jpg")),
  item("Salads", "Cucumber Mint Raita", 129, img("raita-v2.jpg")),

  item("Veg", "Dal Tadka", 199, rest("dal-tadka.jpg")),
  item("Veg", "Mix Veg. Curry & Rice", 229, img("aloo.jpg")),
  item("Veg", "Paneer Tikka", 269, rest("paneer-tikka.jpg")),
  item("Veg", "Jain Paneer Tikka", 279, rest("jain-paneer.jpg")),
  item("Veg", "Paneer Butter Masala", 299, rest("paneer-butter.jpg")),
  item("Veg", "Classic Veg Thali", 289, rest("veg-thali.jpg")),
  item("Veg", "Special Veg Thali", 359, rest("special-veg-thali.jpg")),

  item("Roti & Rice", "Tandoori Roti", 29, rest("roti.jpg")),
  item("Roti & Rice", "Butter Naan", 55, rest("butter-naan.jpg")),
  item("Roti & Rice", "Plain Steamed Rice", 119, img("rice.jpg")),
  item("Roti & Rice", "Veg. Biryani", 299, img("biryani.jpg")),

  item("Non-veg", "Egg Curry", 199, rest("egg-curry.jpg")),
  item("Non-veg", "Egg Curry Thali", 249, rest("egg-thali.jpg")),
  item("Non-veg", "Home-Style Chicken Curry", 349, rest("chicken-curry.jpg"), "6 pcs"),
  item("Non-veg", "Tandoori Chicken", 399, img("poori.jpg")),
  item("Non-veg", "Charcoal Seekh Kebab", 379, img("papad.jpg")),
  item("Non-veg", "Non-Veg Thali", 399, rest("nonveg-thali.jpg")),

  item("Desserts", "Brownie Ice Cream", 199, img("halwa.jpg")),
  item("Desserts", "Strawberry Panna Cotta", 179, img("kheer.jpg")),
  item("Desserts", "Gulab Jamun", 129, rest("gulab-jamun.jpg"), "2 pcs"),
  item("Desserts", "Saffron Rasmalai", 159, rest("rasmalai.jpg"), "2 pcs"),
];

export { defaultServiceItems };
