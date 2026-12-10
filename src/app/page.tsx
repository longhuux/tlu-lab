import { AppShell } from "@/components/app-shell";
import { Schedule } from "@/components/schedule";
import { Welcome } from "@/components/welcome";
import { isConfigured } from "@/lib/config";
import { currentUser } from "@/lib/session";
import { listBookings, listCatalog, listOccupied } from "@/services/labs";
import {
  addDays,
  isIsoDate,
  todayInVietnam,
  weekStart,
} from "@/services/rules";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const configured = isConfigured();
  const user = await currentUser();
  if (!user) return <Welcome configured={configured} />;

  const staff = user.isStaff === true;
  const today = todayInVietnam();
  const { week } = await searchParams;
  const start = weekStart(
    typeof week === "string" && isIsoDate(week) ? week : today,
  );
  const [catalog, occupied, bookings] = await Promise.all([
    listCatalog(),
    listOccupied(start, addDays(start, 6)),
    staff ? [] : listBookings({ userId: user.id }),
  ]);

  return (
    <AppShell name={user.name} staff={staff}>
      <Schedule
        {...catalog}
        audience={staff ? "staff" : "member"}
        occupied={occupied}
        bookings={bookings}
        start={start}
        today={today}
        now={Date.now()}
      />
    </AppShell>
  );
}
