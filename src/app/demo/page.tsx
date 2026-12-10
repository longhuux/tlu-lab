import { AppShell } from "@/components/app-shell";
import { Schedule } from "@/components/schedule";
import {
  addDays,
  isIsoDate,
  todayInVietnam,
  weekStart,
} from "@/services/rules";
import type { Equipment, OccupiedSlot, Room } from "@/services/contracts";

export const dynamic = "force-dynamic";

const rooms: Room[] = [
  {
    id: "lab301",
    name: "Lab 301",
    location: "Tầng 3, khu A",
    capacity: 32,
    status: "active",
  },
  {
    id: "lab302",
    name: "Lab 302",
    location: "Tầng 3, khu A",
    capacity: 24,
    status: "active",
  },
  {
    id: "lab405",
    name: "Lab 405",
    location: "Tầng 4, khu A",
    capacity: 24,
    status: "maintenance",
  },
];

const equipment: Equipment[] = [
  {
    id: "arduino",
    name: "Bộ Arduino Uno",
    price: 480_000,
    total: 10,
    available: 8,
  },
  {
    id: "projector",
    name: "Máy chiếu",
    price: 8_500_000,
    total: 2,
    available: 2,
  },
  {
    id: "sensor",
    name: "Bộ cảm biến thực hành",
    price: 320_000,
    total: 15,
    available: 12,
  },
];

export default async function Demo({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const today = todayInVietnam();
  const { week } = await searchParams;
  const start = weekStart(
    typeof week === "string" && isIsoDate(week) ? week : today,
  );
  const occupied: OccupiedSlot[] = [
    { labId: "lab301", date: addDays(start, 1), slot: 2 },
    { labId: "lab301", date: addDays(start, 3), slot: 3 },
    { labId: "lab301", date: addDays(start, 4), slot: 1 },
    { labId: "lab302", date: addDays(start, 2), slot: 1 },
  ];
  return (
    <AppShell>
      <Schedule
        rooms={rooms}
        equipment={equipment}
        occupied={occupied}
        bookings={[]}
        start={start}
        today={today}
        now={Date.now()}
        audience="demo"
      />
    </AppShell>
  );
}
