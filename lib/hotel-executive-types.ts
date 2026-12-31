export type ExecutiveRange = "7d" | "30d" | "month";

export type ExecutiveDayPoint = {
  date: string;
  label: string;
  roomRevenue: number;
  roomServiceRevenue: number;
  totalRevenue: number;
  orders: number;
};

export type ExecutiveTopItem = {
  name: string;
  qty: number;
  sales: number;
  sharePercent: number;
};

export type ExecutiveTopGuest = {
  key: string;
  name: string;
  phone: string;
  totalStays: number;
  totalSpent: number;
  repeat: boolean;
  lastRoom: string;
};

export type ExecutiveStatusSlice = {
  key: "pending" | "preparing" | "ready" | "completed" | "cancelled";
  label: string;
  count: number;
  color: string;
};

export type HotelExecutiveData = {
  range: ExecutiveRange;
  from: string;
  to: string;
  periodDays: number;
  totalRooms: number;
  totalRevenue: number;
  roomRevenue: number;
  roomServiceRevenue: number;
  gstCollected: number;
  discountTotal: number;
  billsCount: number;
  nightsSold: number;
  adr: number;
  revpar: number;
  payments: {
    cash: number;
    upi: number;
    card: number;
    total: number;
  };
  repeatGuestsCount: number;
  totalGuestsCount: number;
  repeatGuestPercent: number;
  dailyTrend: ExecutiveDayPoint[];
  peakHours: { label: string; value: number }[];
  peakLabel: string;
  peakOrders: number;
  statusSlices: ExecutiveStatusSlice[];
  topItems: ExecutiveTopItem[];
  topGuests: ExecutiveTopGuest[];
  today: {
    date: string;
    totalRevenue: number;
    roomSettled: number;
    roomServiceSales: number;
    openFolio: number;
    cash: number;
    upi: number;
    card: number;
    arrivals: number;
    departures: number;
    dirtyRooms: number;
    openRequests: number;
    openKitchen: number;
    activeRooms: number;
    totalRooms: number;
    occupancyPercent: number;
  };
};
