import { demoStayWindow } from "@/lib/hotel-demo-stay";
import { defaultServiceItems } from "@/lib/hotel-menu-seed";

/** Seed rooms — forever demo QR tokens (restored on process restart). */
export const hotelSeed = {
  "himalayan-roost": {
    name: "The Himalayan Roost",
    venueTypes: ["hotel"] as ["hotel"],
    reception: "Reception · 82638-76108",
    phone: "82638-76108",
    address: "Mall Road, Manali",
    roomServiceOpen: true,
    checkInTime: "14:00",
    checkOutTime: "11:00",
    heroImage: "/hotel/room-hero.jpg",
    serviceCategories: [
      "Beverages",
      "Breakfast",
      "Snacks",
      "Chinese",
      "Salads",
      "Veg",
      "Roti & Rice",
      "Non-veg",
      "Desserts",
    ],
    serviceItems: structuredClone(defaultServiceItems),
    rooms: [
      {
        roomToken: "hr7k2m9xq4p8w3n1",
        ...demoStayWindow("204", 14),
        wifiName: "Himalayan-Guest",
        wifiPassword: "Roost204Stay",
        guestName: "Aman Sharma",
        guestPhone: "9876543210",
        guestEmail: "aman.sharma@email.com",
        stayGuests: [
          { id: "sg-204-1", name: "Aman Sharma", age: 32, kind: "adult" as const },
          { id: "sg-204-2", name: "Riya Sharma", age: 8, kind: "child" as const },
        ],
        room: "204",
        roomLabel: "Room 204",
        roomType: "Deluxe",
      },
      {
        roomToken: "hr5n8q2w7v1x4y6z",
        ...demoStayWindow("205", 15),
        wifiName: "Himalayan-Guest",
        wifiPassword: "Roost205Stay",
        guestName: "Neha Verma",
        guestPhone: "9123456780",
        guestEmail: "neha.verma@email.com",
        stayGuests: [{ id: "sg-205-1", name: "Neha Verma", age: 28, kind: "adult" as const }],
        room: "205",
        roomLabel: "Room 205",
        roomType: "Standard",
      },
    ],
  },
};
