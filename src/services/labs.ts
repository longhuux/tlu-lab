import { Types, type ClientSession } from "mongoose";
import { connectDatabase } from "../lib/database";
import { BookingModel, EquipmentModel, LabModel } from "../models/models";
import type {
  Booking,
  BookingInput,
  Equipment,
  Loan,
  OccupiedSlot,
  Room,
} from "./contracts";
import {
  calculatePenalty,
  hasSlotStarted,
  todayInVietnam,
  validDueDate,
} from "./rules";

export class DomainError extends Error {}

export async function listCatalog(): Promise<{
  rooms: Room[];
  equipment: Equipment[];
}> {
  await connectDatabase();
  const [rooms, equipment] = await Promise.all([
    LabModel.find().sort({ name: 1 }).lean(),
    EquipmentModel.find().sort({ name: 1 }).lean(),
  ]);
  return {
    rooms: rooms.map(({ _id, name, location, capacity, status }) => ({
      id: _id.toString(),
      name,
      location,
      capacity,
      status,
    })),
    equipment: equipment.map(({ _id, name, price, total, available }) => ({
      id: _id.toString(),
      name,
      price,
      total,
      available,
    })),
  };
}

export async function listOccupied(
  from: string,
  to: string,
): Promise<OccupiedSlot[]> {
  await connectDatabase();
  const entries = await BookingModel.find({
    date: { $gte: from, $lte: to },
    holdsSlot: true,
  })
    .select({ _id: 0, labId: 1, date: 1, slot: 1 })
    .lean();
  return entries.map(({ labId, date, slot }) => ({ labId, date, slot }));
}

export async function listBookings(
  scope: "all" | { userId: string },
): Promise<Booking[]> {
  await connectDatabase();
  const entries = await BookingModel.find(scope === "all" ? {} : scope)
    .sort({ date: -1, slot: -1 })
    .lean();
  return entries.map((entry) => ({
    id: entry._id.toString(),
    labId: entry.labId,
    labName: entry.labName,
    userId: entry.userId,
    memberName: entry.memberName,
    memberEmail: entry.memberEmail,
    date: entry.date,
    slot: entry.slot,
    purpose: entry.purpose,
    status: entry.status,
    loans: entry.loans,
  }));
}

export async function createBooking(
  actor: { id: string; name: string; email: string },
  input: BookingInput,
) {
  if (hasSlotStarted(input.date, input.slot))
    throw new DomainError("Ca này đã bắt đầu. Hãy chọn ca khác.");
  const { dueDate } = input;
  if (input.items.length && (!dueDate || !validDueDate(input.date, dueDate))) {
    throw new DomainError(
      "Hạn trả phải từ ngày đặt phòng đến tối đa 7 ngày sau.",
    );
  }
  const uniqueIds = new Set(
    input.items.map((item) => item.equipmentId.toLowerCase()),
  );
  if (uniqueIds.size !== input.items.length)
    throw new DomainError("Mỗi loại thiết bị chỉ được chọn một lần.");

  const database = await connectDatabase();
  try {
    await database.connection.transaction(async (session) => {
      // Lock catalog records so maintenance and deletion cannot race with a booking.
      const lab = await LabModel.findOneAndUpdate(
        { _id: input.labId, status: "active" },
        { $inc: { catalogVersion: 1 } },
        { session },
      );
      if (!lab) throw new DomainError("Phòng đã ngừng nhận đặt lịch.");

      const loans: Loan[] = [];
      if (dueDate) {
        const orderedItems = [...input.items].sort((a, b) =>
          a.equipmentId.localeCompare(b.equipmentId),
        );
        for (const item of orderedItems) {
          const equipment = await EquipmentModel.findByIdAndUpdate(
            item.equipmentId,
            { $inc: { catalogVersion: 1 } },
            { session },
          );
          if (!equipment || equipment.total < item.quantity) {
            throw new DomainError(
              "Một thiết bị không còn đủ số lượng trong kho.",
            );
          }
          loans.push({
            id: new Types.ObjectId().toString(),
            equipmentId: equipment.id,
            name: equipment.name,
            price: equipment.price,
            quantity: item.quantity,
            dueDate,
            status: "requested",
            damaged: 0,
            lost: 0,
          });
        }
      }
      await BookingModel.create(
        [
          {
            labId: lab.id,
            labName: lab.name,
            userId: actor.id,
            memberName: actor.name,
            memberEmail: actor.email,
            date: input.date,
            slot: input.slot,
            purpose: input.purpose,
            status: "pending",
            holdsSlot: true,
            loans,
          },
        ],
        { session },
      );
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new DomainError("Ca này vừa được đặt. Hãy chọn ca khác.");
    }
    throw error;
  }
}

export async function decideBooking(
  id: string,
  decision: "approved" | "rejected",
) {
  await connectDatabase();
  const update =
    decision === "rejected"
      ? { status: decision, holdsSlot: false, "loans.$[].status": "cancelled" }
      : { status: decision };
  const result = await BookingModel.updateOne(
    { _id: id, status: "pending" },
    { $set: update },
  );
  if (!result.matchedCount) throw new DomainError("Đơn này đã được xử lý.");
}

async function updateLoan(
  bookingId: string,
  loanId: string,
  update: (loan: Loan, session: ClientSession) => Promise<void>,
) {
  const database = await connectDatabase();
  await database.connection.transaction(async (session) => {
    const booking = await BookingModel.findOne({
      _id: bookingId,
      status: "approved",
    }).session(session);
    const loan = booking?.loans.find((item) => item.id === loanId);
    if (!booking || !loan)
      throw new DomainError("Không tìm thấy thiết bị trong đơn đã duyệt.");
    await update(loan, session);
    await booking.save({ session });
  });
}

export async function handOut(bookingId: string, loanId: string) {
  await updateLoan(bookingId, loanId, async (loan, session) => {
    if (loan.status !== "requested")
      throw new DomainError("Thiết bị này đã được xử lý.");
    const result = await EquipmentModel.updateOne(
      { _id: loan.equipmentId, available: { $gte: loan.quantity } },
      { $inc: { available: -loan.quantity } },
      { session },
    );
    if (!result.matchedCount)
      throw new DomainError("Hiện không đủ thiết bị sẵn sàng để bàn giao.");
    loan.status = "borrowed";
  });
}

export async function receive(
  bookingId: string,
  loanId: string,
  result: { damaged: number; lost: number },
) {
  await updateLoan(bookingId, loanId, async (loan, session) => {
    if (loan.status !== "borrowed")
      throw new DomainError("Chỉ thu hồi được thiết bị đã bàn giao.");
    const unusable = result.damaged + result.lost;
    if (unusable > loan.quantity)
      throw new DomainError("Tổng số hỏng và mất vượt quá số lượng đã mượn.");
    const inventory = await EquipmentModel.updateOne(
      { _id: loan.equipmentId },
      { $inc: { available: loan.quantity - unusable, total: -unusable } },
      { session },
    );
    if (!inventory.matchedCount)
      throw new DomainError("Không tìm thấy thiết bị trong kho.");
    const date = todayInVietnam();
    const penalty = calculatePenalty(loan, { date, ...result });
    loan.status = "returned";
    loan.returnedDate = date;
    loan.damaged = result.damaged;
    loan.lost = result.lost;
    if (penalty.amount > 0) loan.penalty = { ...penalty, paid: false };
  });
}

export async function payPenalty(bookingId: string, loanId: string) {
  await updateLoan(bookingId, loanId, async (loan) => {
    if (!loan.penalty || loan.penalty.paid)
      throw new DomainError("Khoản phí này đã được xử lý.");
    loan.penalty.paid = true;
  });
}

export async function saveRoom(input: Omit<Room, "id">, id?: string) {
  await connectDatabase();
  if (!id) {
    await LabModel.create(input);
    return;
  }
  const result = await LabModel.updateOne({ _id: id }, { $set: input });
  if (!result.matchedCount) throw new DomainError("Không tìm thấy phòng.");
}

export async function saveEquipment(
  input: Omit<Equipment, "id" | "available">,
  id?: string,
) {
  const database = await connectDatabase();
  if (!id) {
    await EquipmentModel.create({ ...input, available: input.total });
    return;
  }
  await database.connection.transaction(async (session) => {
    const current = await EquipmentModel.findById(id).session(session);
    if (!current) throw new DomainError("Không tìm thấy thiết bị.");
    const borrowed = current.total - current.available;
    if (input.total < borrowed)
      throw new DomainError("Tổng số không thể thấp hơn số đang cho mượn.");
    current.set({ ...input, available: input.total - borrowed });
    await current.save({ session });
  });
}

export async function deleteCatalogItem(
  kind: "room" | "equipment",
  id: string,
) {
  const database = await connectDatabase();
  await database.connection.transaction(async (session) => {
    const deleted =
      kind === "room"
        ? await LabModel.deleteOne({ _id: id }, { session })
        : await EquipmentModel.deleteOne({ _id: id }, { session });
    if (!deleted.deletedCount) throw new DomainError("Mục này đã được xóa.");
    const history = await BookingModel.exists(
      kind === "room" ? { labId: id } : { "loans.equipmentId": id },
    ).session(session);
    if (history)
      throw new DomainError("Mục này đã có lịch sử đặt và không thể xóa.");
  });
}
