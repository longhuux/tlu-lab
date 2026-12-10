import mongoose, { type Model, Schema } from "mongoose";
import type { Booking, Equipment, Loan, Room } from "../services/contracts";

type RoomRecord = Omit<Room, "id"> & { catalogVersion: number };
type EquipmentRecord = Omit<Equipment, "id"> & { catalogVersion: number };
type BookingRecord = Omit<Booking, "id"> & { holdsSlot: boolean };

const roomSchema = new Schema<RoomRecord>({
  name: { type: String, required: true },
  location: { type: String, required: true },
  capacity: { type: Number, required: true },
  status: { type: String, enum: ["active", "maintenance"], default: "active" },
  catalogVersion: { type: Number, default: 0, select: false },
});

const equipmentSchema = new Schema<EquipmentRecord>({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  total: { type: Number, required: true },
  available: { type: Number, required: true },
  catalogVersion: { type: Number, default: 0, select: false },
});

const penaltySchema = new Schema<NonNullable<Loan["penalty"]>>(
  {
    amount: { type: Number, required: true },
    lateDays: { type: Number, required: true },
    paid: { type: Boolean, required: true },
  },
  { _id: false, id: false },
);

const loanSchema = new Schema<Loan>(
  {
    id: { type: String, required: true },
    equipmentId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    dueDate: { type: String, required: true },
    status: {
      type: String,
      enum: ["requested", "borrowed", "returned", "cancelled"],
      required: true,
    },
    damaged: { type: Number, default: 0 },
    lost: { type: Number, default: 0 },
    returnedDate: String,
    penalty: penaltySchema,
  },
  { _id: false, id: false },
);

const bookingSchema = new Schema<BookingRecord>(
  {
    labId: { type: String, required: true },
    labName: { type: String, required: true },
    userId: { type: String, required: true },
    memberName: { type: String, required: true },
    memberEmail: { type: String, required: true },
    date: { type: String, required: true },
    slot: { type: Number, enum: [1, 2, 3, 4], required: true },
    purpose: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      required: true,
    },
    holdsSlot: { type: Boolean, required: true },
    loans: { type: [loanSchema], default: [] },
  },
  { timestamps: true },
);

bookingSchema.index(
  { labId: 1, date: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: { holdsSlot: true },
    name: "unique_active_slot",
  },
);
bookingSchema.index({ date: 1, holdsSlot: 1 });
bookingSchema.index({ userId: 1, date: -1, slot: -1 });
bookingSchema.index({ "loans.equipmentId": 1 });

export const LabModel =
  (mongoose.models.Lab as Model<RoomRecord> | undefined) ??
  mongoose.model<RoomRecord>("Lab", roomSchema);
export const EquipmentModel =
  (mongoose.models.Equipment as Model<EquipmentRecord> | undefined) ??
  mongoose.model<EquipmentRecord>("Equipment", equipmentSchema, "equipment");
export const BookingModel =
  (mongoose.models.Booking as Model<BookingRecord> | undefined) ??
  mongoose.model<BookingRecord>("Booking", bookingSchema);
