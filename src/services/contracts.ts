import { z } from "zod";
import { isIsoDate } from "./rules";

export const id = z.string().regex(/^[a-f\d]{24}$/i, "Mã không hợp lệ.");
export const dateValue = z.string().refine(isIsoDate, "Ngày không hợp lệ.");
const quantity = z.number().int().min(0).max(100_000);
const name = z.string().trim().min(1, "Nhập tên.").max(100);
export const roomInput = z.object({
  name,
  location: z.string().trim().min(1, "Nhập vị trí.").max(100),
  capacity: quantity.min(1),
  status: z.enum(["active", "maintenance"]),
});
export const equipmentInput = z.object({
  name,
  total: quantity,
  price: z.number().int().min(0).max(1_000_000_000),
});
export const bookingInput = z.object({
  labId: id,
  date: dateValue,
  slot: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  purpose: z.string().trim().min(1, "Nhập mục đích sử dụng.").max(500),
  dueDate: dateValue.optional(),
  items: z
    .array(z.object({ equipmentId: id, quantity: quantity.min(1) }))
    .max(50),
});
export const resultInput = z.object({ damaged: quantity, lost: quantity });
export const decisionInput = z.enum(["approved", "rejected"]);
export const catalogInput = z.enum(["room", "equipment"]);

export type Room = z.infer<typeof roomInput> & { id: string };
export type Equipment = z.infer<typeof equipmentInput> & {
  id: string;
  available: number;
};
export type BookingInput = z.infer<typeof bookingInput>;
export type BookingStatus = "pending" | z.infer<typeof decisionInput>;
export type LoanStatus = "requested" | "borrowed" | "returned" | "cancelled";
export type Loan = {
  id: string;
  equipmentId: string;
  name: string;
  price: number;
  quantity: number;
  dueDate: string;
  status: LoanStatus;
  damaged: number;
  lost: number;
  returnedDate?: string;
  penalty?: { amount: number; lateDays: number; paid: boolean };
};
export type Booking = {
  id: string;
  labId: string;
  labName: string;
  userId: string;
  memberName: string;
  memberEmail: string;
  date: string;
  slot: BookingInput["slot"];
  purpose: string;
  status: BookingStatus;
  loans: Loan[];
};
export type OccupiedSlot = Pick<Booking, "labId" | "date" | "slot">;
