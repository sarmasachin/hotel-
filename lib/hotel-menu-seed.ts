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

/** Menu from Himalayan_Roost_Menu_Cinematic_Color.pdf */
const defaultServiceItems: RoomServiceItem[] = [
  item("Beverages", "Tea", 39, img("tea.jpg")),
  item("Beverages", "Ginger Tea", 49, img("tea.jpg")),
  item("Beverages", "Lemon Tea", 49, img("tea.jpg")),
  item("Beverages", "Mint Tea", 49, img("tea.jpg")),
  item("Beverages", "Masala Tea", 49, rest("chai.jpg")),
  item("Beverages", "Coffee", 69, img("coffee.jpg")),
  item("Beverages", "Black Coffee", 39, img("coffee.jpg")),
  item("Beverages", "Hot Milk", 49, img("milk.jpg")),
  item("Beverages", "Hot Chocolate", 249, img("hot-chocolate.jpg")),
  item("Beverages", "Cornflakes with Milk", 249, img("cornflakes.jpg")),

  item("Breakfast", "Plain Slice", 19, img("toast.jpg"), "2 pcs"),
  item("Breakfast", "Butter Toast", 79, img("toast.jpg")),
  item("Breakfast", "Jam Toast", 79, img("toast.jpg")),
  item("Breakfast", "Butter Jam Toast", 119, img("toast.jpg")),
  item("Breakfast", "Plain Parantha", 49, img("parantha.jpg")),
  item("Breakfast", "Aloo / Gobhi Parantha", 89, img("parantha.jpg")),
  item("Breakfast", "Paneer Parantha", 99, img("parantha.jpg")),
  item("Breakfast", "Veg. Tomato Grilled Sandwich", 159, img("sandwich.jpg")),
  item("Breakfast", "Cheese Sandwich", 179, img("sandwich.jpg")),
  item("Breakfast", "Chicken Sandwich", 249, img("sandwich.jpg")),
  item("Breakfast", "Poori Bhaji", 249, img("poori.jpg"), "3 pcs"),
  item("Breakfast", "Channa Bhatura", 249, img("bhatura.jpg"), "2 pcs"),
  item("Breakfast", "Plain Omelette", 99, img("omelette.jpg")),
  item("Breakfast", "Masala Omelette", 149, img("omelette.jpg")),
  item("Breakfast", "Boiled Eggs", 99, rest("egg-thali.jpg"), "2 pcs"),
  item("Breakfast", "Egg Bhurji", 149, rest("egg-curry.jpg")),

  item("Snacks", "Finger Chips (Fries)", 199, img("fries.jpg")),
  item("Snacks", "Veg. Pakoda", 169, img("pakoda.jpg")),
  item("Snacks", "Paneer Pakoda", 199, img("pakoda.jpg"), "8 pcs"),
  item("Snacks", "Chicken Pakoda", 299, rest("chicken-65.jpg"), "6 pcs"),
  item("Snacks", "Chicken Cutlets", 299, img("cutlet.jpg")),
  item("Snacks", "Cheese Cutlets", 249, img("cutlet.jpg")),
  item("Snacks", "Chicken Nuggets", 349, img("nuggets.jpg")),

  item("Chinese", "Veg. Fried Rice", 179, img("fried-rice.jpg")),
  item("Chinese", "Egg Fried Rice", 199, img("fried-rice.jpg")),
  item("Chinese", "Chicken Fried Rice", 299, img("fried-rice.jpg")),
  item("Chinese", "Veg. Chowmein", 149, img("noodles.jpg")),
  item("Chinese", "Egg Chowmein", 249, img("noodles.jpg")),
  item("Chinese", "Chicken Chowmein", 299, img("noodles.jpg")),
  item("Chinese", "Mushroom Chilli", 299, img("mushroom.jpg")),
  item("Chinese", "Chilli Paneer", 349, rest("paneer-tikka.jpg")),
  item("Chinese", "Chilli Chicken (Half)", 349, img("chilli.jpg")),
  item("Chinese", "Chilli Chicken (Full)", 549, img("chilli.jpg")),
  item("Chinese", "Veg. Manchurian", 249, img("manchurian.jpg")),
  item("Chinese", "Chicken Manchurian", 549, img("manchurian.jpg")),

  item("Salads", "Onion Salad", 79, img("salad.jpg")),
  item("Salads", "Green Salad", 119, img("salad.jpg")),
  item("Salads", "Plain Raita", 99, img("raita-v2.jpg")),
  item("Salads", "Veg. Raita", 149, img("raita-v2.jpg")),
  item("Salads", "Boondi Raita", 179, img("raita-v2.jpg")),
  item("Salads", "Papad", 19, img("papad.jpg"), "1 pc"),
  item("Salads", "Fried Papad", 39, img("papad.jpg"), "1 pc"),
  item("Salads", "Masala Papad", 99, img("papad.jpg"), "2 pcs"),

  item("Veg", "Rajma Dal", 249, rest("dal-tadka.jpg")),
  item("Veg", "Chana Masala", 249, img("mix-veg.jpg")),
  item("Veg", "Dal Fry", 199, rest("dal-tadka.jpg")),
  item("Veg", "Dal Makhani", 249, rest("dal-tadka.jpg")),
  item("Veg", "Aloo Gobhi", 199, img("aloo.jpg")),
  item("Veg", "Aloo Mutter", 199, img("aloo.jpg")),
  item("Veg", "Mix Veg.", 199, img("mix-veg.jpg")),
  item("Veg", "Veg. Kofta", 249, img("mix-veg.jpg")),
  item("Veg", "Zeera Aloo", 199, img("aloo.jpg")),
  item("Veg", "Kadi Pakoda", 249, img("pakoda.jpg")),
  item("Veg", "Cheese Tomato", 259, rest("paneer-butter.jpg")),
  item("Veg", "Paneer Do Pyaza", 249, rest("paneer-butter.jpg")),
  item("Veg", "Mutter Paneer", 269, rest("paneer-butter.jpg")),
  item("Veg", "Paneer Bhurji", 249, rest("jain-paneer.jpg")),
  item("Veg", "Paneer Butter Masala", 299, rest("paneer-butter.jpg")),
  item("Veg", "Palak Paneer", 249, rest("paneer-tikka.jpg")),
  item("Veg", "Shahi Paneer", 299, rest("paneer-butter.jpg")),
  item("Veg", "Kadai Paneer", 249, rest("paneer-tikka.jpg")),

  item("Roti & Rice", "Plain Roti", 19, rest("roti.jpg")),
  item("Roti & Rice", "Butter Roti", 29, rest("butter-naan.jpg")),
  item("Roti & Rice", "Plain Rice", 119, img("rice.jpg")),
  item("Roti & Rice", "Zeera Rice", 179, img("rice.jpg")),
  item("Roti & Rice", "Veg. Pulao", 219, img("fried-rice.jpg")),
  item("Roti & Rice", "Peas Pulao", 199, img("fried-rice.jpg")),
  item("Roti & Rice", "Veg. Biryani", 299, img("biryani.jpg")),
  item("Roti & Rice", "Egg Pulao", 199, img("fried-rice.jpg")),
  item("Roti & Rice", "Chicken Biryani", 379, img("biryani.jpg")),

  item("Non-veg", "Egg Curry", 199, rest("egg-curry.jpg")),
  item("Non-veg", "Chicken Curry", 349, rest("chicken-curry.jpg"), "6 pcs"),
  item("Non-veg", "Butter Chicken (Half)", 349, img("butter-chicken.jpg")),
  item("Non-veg", "Butter Chicken (Full)", 649, img("butter-chicken.jpg")),
  item("Non-veg", "Kadai Chicken (Half)", 349, rest("chicken-curry.jpg")),
  item("Non-veg", "Kadai Chicken (Full)", 649, rest("chicken-curry.jpg")),

  item("Desserts", "Suji Ka Halwa", 149, img("halwa.jpg")),
  item("Desserts", "Rice Pudding (Kheer)", 149, img("kheer.jpg")),
  item("Desserts", "Semiyan Kheer", 199, img("kheer.jpg")),
  item("Desserts", "Gulab Jamun", 149, rest("gulab-jamun.jpg"), "2 pcs"),
];

export { defaultServiceItems };
