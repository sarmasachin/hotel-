export const LANDING_BRAND = "QorMenu";

export const RESTAURANT_DEMO = "/demo/restaurant";
export const HOTEL_DEMO = "/demo/hotel";
export const HOTEL_SIGNUP = "/hotel-signup";
export const RESTAURANT_SIGNUP = "/restaurant-signup";
export const RESTAURANT_LOGIN = "/login";
export const HOTEL_LOGIN = "/login?venue=hotel";

export const DISHES = [
  { src: "/menu/paneer-tikka.jpg", alt: "Paneer tikka with mint chutney", name: "Paneer tikka" },
  { src: "/menu/butter-naan.jpg", alt: "Butter naan on a white plate", name: "Butter naan" },
  { src: "/menu/chicken-curry.jpg", alt: "Chicken curry in a white bowl", name: "Chicken curry" },
  { src: "/menu/veg-thali.jpg", alt: "Vegetarian thali with rice, dal, and roti", name: "Veg thali" },
  { src: "/hotel/menu/coffee.jpg", alt: "Three coffees held together", name: "Room coffee" },
  { src: "/menu/dal-tadka.jpg", alt: "Dal tadka in a bowl", name: "Dal tadka" },
] as const;

export const RESTAURANT_POINTS = [
  "Table QR opens a visual menu with dish photos, dietary marks, and live pricing.",
  "Guests order to the kitchen, track status, summon a waiter, or ask for the bill.",
  "Kitchen, reception, waiter, and owner boards stay synchronized in real time.",
  "Full owner control over sold-out stock, offers, reservations, and billing.",
] as const;

export const HOTEL_POINTS = [
  "Each suite has its own QR, discreetly locked behind OTP stay verification.",
  "Guests order room service, request towels or water, copy Wi-Fi, and share feedback.",
  "Front desk, housekeeping, and room service each operate from their own live board.",
  "Room nights, dining charges, and GST settle seamlessly onto one guest folio.",
] as const;

export const STEPS = [
  {
    n: "01",
    title: "Place the QR",
    text: "Print a code for each table or room. Guests scan with the phone camera. No app to download.",
    image: "/menu/chai.jpg",
    alt: "Masala chai served at the table",
  },
  {
    n: "02",
    title: "Guest orders or asks",
    text: "The menu opens with photos. A table order goes to the kitchen. A room request goes to the right hotel team.",
    image: "/menu/special-veg-thali.jpg",
    alt: "Special vegetarian thali from the guest menu",
  },
  {
    n: "03",
    title: "Staff close the loop",
    text: "Kitchen marks the order ready. Reception or front desk settles the bill. Housekeeping clears the room.",
    image: "/menu/chicken-65.jpg",
    alt: "Chicken 65 plated for kitchen service",
  },
] as const;

export const ROLES = [
  {
    title: "Guest",
    text: "Scan, browse, order, track, and ask for help from the same phone.",
    items: ["Table and takeaway menu", "Room QR after stay OTP", "Order tracking and feedback"],
    image: "/menu/lassi.jpg",
    alt: "Sweet lassi served to a guest",
  },
  {
    title: "Staff",
    text: "Each role sees only the board they work on, with a sound when something new arrives.",
    items: ["Restaurant kitchen, reception, waiter", "Hotel kitchen, front desk, housekeeping", "Live requests beside the orders"],
    image: "/hotel/menu/coffee.jpg",
    alt: "Staff serving coffee to guests",
  },
  {
    title: "Owner",
    text: "Run the floor or the property from one dashboard, including more than one hotel.",
    items: ["Menu, tables, QR, staff, reports", "Rooms, stays, booking sheet, bills", "Alerts, feedback, and audit"],
    image: "/menu/nonveg-thali.jpg",
    alt: "Non-vegetarian thali from the restaurant menu",
  },
] as const;

export const FEATURES = [
  {
    title: "Live QR menu",
    text: "Photos, prices, and veg marks. A sold-out dish disappears from the guest menu.",
    image: "/menu/paneer-butter.jpg",
    alt: "Paneer butter masala on the live menu",
  },
  {
    title: "Kitchen tickets",
    text: "Table, takeaway, and room-service orders land on the kitchen board.",
    image: "/menu/egg-thali.jpg",
    alt: "Egg thali prepared for a kitchen ticket",
  },
  {
    title: "Table service",
    text: "Call waiter and request bill reach reception without another trip to the table.",
    image: "/menu/roti.jpg",
    alt: "Tandoori roti served at the table",
  },
  {
    title: "UPI confirmation",
    text: "Guests can pay by UPI. Staff confirm the payment. The phone cannot mark it paid.",
    image: "/menu/gulab-jamun.jpg",
    alt: "Gulab jamun served at the end of a meal",
  },
  {
    title: "Reservations",
    text: "Guests can request a table. The owner sees reservations with the floor.",
    image: "/menu/rasmalai.jpg",
    alt: "Rasmalai served for a reserved table",
  },
  {
    title: "Room stay lock",
    text: "Wi-Fi, room service, and requests stay closed until the guest verifies the stay.",
    image: "/hotel/room-hero.jpg",
    alt: "Hotel room kept locked until stay verification",
  },
  {
    title: "Stay folio",
    text: "Room nights and room-service orders collect on one bill, with GST when it is set.",
    image: "/menu/jain-paneer.jpg",
    alt: "Jain paneer tikka ordered through room service",
  },
  {
    title: "Housekeeping",
    text: "Dirty, cleaning, and ready rooms stay visible to housekeeping and the owner.",
    image: "/hotel/room-hero.jpg",
    alt: "Hotel room ready after housekeeping",
  },
] as const;

export const DEMO_CARDS = [
  {
    image: "/menu/special-veg-thali.jpg",
    alt: "Special vegetarian thali from the restaurant demo menu",
  },
  {
    image: "/hotel/room-hero.jpg",
    alt: "Hotel room used for the stay demo",
  },
] as const;

export const CONTACT_NEXT = [
  { n: "01", title: "Share your setup", text: "Tell us whether you run a restaurant, a hotel, or both." },
  { n: "02", title: "Tailored walkthrough", text: "We reply directly by email with the right setup for your property." },
  { n: "03", title: "Try the live demos", text: "Explore QorMenu Restaurant and QorMenu Hotel anytime while we get back to you." },
] as const;

export const FAQS = [
  {
    q: "Do guests need an app?",
    a: "Not at all. Guests simply scan with their phone camera—everything opens instantly in the browser.",
  },
  {
    q: "Can this run a restaurant and a hotel?",
    a: "Yes. Restaurant tables and hotel suites use dedicated boards, menus, and role-based staff logins.",
  },
  {
    q: "Where does a room-service order go?",
    a: "It lands straight on the hotel kitchen board with the suite number, and charges add automatically to that stay's folio.",
  },
  {
    q: "Can I try it before setting up my own place?",
    a: "Yes. Open the QorMenu Restaurant table demo or the QorMenu Hotel suite demo from this page to test ordering, Wi-Fi copy, requests, and a sample stay bill.",
  },
  {
    q: "How does a restaurant start?",
    a: "Create a restaurant account, then configure your menu, tables, and staff logins from the owner dashboard.",
  },
  {
    q: "How does a hotel start?",
    a: "Create a hotel account, then add suites, room-service items, and staff logins from the owner dashboard.",
  },
  {
    q: "Is payment automatic?",
    a: "Guests can pay via UPI and attach a screenshot, while reception keeps final confirmation control.",
  },
] as const;
