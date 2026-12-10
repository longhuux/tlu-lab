"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { currentUser } from "@/lib/session";
import {
  bookingInput,
  catalogInput,
  decisionInput,
  equipmentInput,
  id,
  resultInput,
  roomInput,
} from "@/services/contracts";
import * as labs from "@/services/labs";

async function mutate(
  allowedRole: "staff" | "member",
  run: (user: { id: string; name: string; email: string }) => Promise<void>,
) {
  try {
    const user = await currentUser();
    if (!user)
      return { error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." };
    const role = user.isStaff === true ? "staff" : "member";
    if (role !== allowedRole)
      return {
        error:
          allowedRole === "staff"
            ? "Thao tác này dành cho cán bộ phòng lab."
            : "Đặt phòng dành cho sinh viên và giảng viên.",
      };
    await run(user);
    revalidatePath("/");
    revalidatePath("/admin");
    return { error: null };
  } catch (error) {
    if (error instanceof labs.DomainError) return { error: error.message };
    if (error instanceof ZodError)
      return { error: error.issues[0]?.message || "Dữ liệu không hợp lệ." };
    console.error(
      "TLU Lab mutation failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    return { error: "Không lưu được thay đổi. Vui lòng thử lại." };
  }
}

export async function submitBooking(input: unknown) {
  return mutate("member", (user) =>
    labs.createBooking(user, bookingInput.parse(input)),
  );
}

export async function decideBooking(bookingId: string, decision: unknown) {
  return mutate("staff", () =>
    labs.decideBooking(id.parse(bookingId), decisionInput.parse(decision)),
  );
}

export async function handOut(bookingId: string, loanId: string) {
  return mutate("staff", () =>
    labs.handOut(id.parse(bookingId), id.parse(loanId)),
  );
}

export async function receive(
  bookingId: string,
  loanId: string,
  result: unknown,
) {
  return mutate("staff", () =>
    labs.receive(
      id.parse(bookingId),
      id.parse(loanId),
      resultInput.parse(result),
    ),
  );
}

export async function payPenalty(bookingId: string, loanId: string) {
  return mutate("staff", () =>
    labs.payPenalty(id.parse(bookingId), id.parse(loanId)),
  );
}

export async function saveRoom(input: unknown, roomId?: string) {
  return mutate("staff", () =>
    labs.saveRoom(roomInput.parse(input), id.optional().parse(roomId)),
  );
}

export async function saveEquipment(input: unknown, equipmentId?: string) {
  return mutate("staff", () =>
    labs.saveEquipment(
      equipmentInput.parse(input),
      id.optional().parse(equipmentId),
    ),
  );
}

export async function deleteCatalogItem(kind: unknown, itemId: string) {
  return mutate("staff", () =>
    labs.deleteCatalogItem(catalogInput.parse(kind), id.parse(itemId)),
  );
}
