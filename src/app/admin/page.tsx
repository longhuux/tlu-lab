import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/admin-console";
import { AppShell } from "@/components/app-shell";
import { currentUser } from "@/lib/session";
import { listBookings, listCatalog } from "@/services/labs";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await currentUser();
  if (user?.isStaff !== true) redirect("/");
  const [catalog, bookings] = await Promise.all([
    listCatalog(),
    listBookings("all"),
  ]);
  return (
    <AppShell name={user.name} section="admin" staff>
      <AdminConsole {...catalog} bookings={bookings} />
    </AppShell>
  );
}
