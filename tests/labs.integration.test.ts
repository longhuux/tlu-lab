import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectDatabase } from "../src/lib/database";
import { BookingModel, EquipmentModel, LabModel } from "../src/models/models";
import type { BookingInput } from "../src/services/contracts";
import {
  createBooking,
  decideBooking,
  deleteCatalogItem,
  handOut,
  listBookings,
  listOccupied,
  payPenalty,
  receive,
  saveEquipment,
} from "../src/services/labs";
import { addDays, todayInVietnam } from "../src/services/rules";

describe.skipIf(process.env.TLU_MONGO_TEST !== "1")(
  "Nghiệp vụ với MongoDB replica set",
  () => {
    let database: MongoMemoryReplSet | undefined;
    let labId: string;
    let equipmentId: string;
    let input: BookingInput;
    const user = {
      id: "member-1",
      name: "Thành viên thử",
      email: "member@example.test",
    };

    beforeAll(async () => {
      database = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: "wiredTiger" },
      });
      process.env.MONGODB_URI = database.getUri();
      process.env.MONGODB_DB = "tlu_lab_test";
      await connectDatabase();
    }, 180_000);

    beforeEach(async () => {
      await Promise.all([
        BookingModel.deleteMany({}),
        EquipmentModel.deleteMany({}),
        LabModel.deleteMany({}),
      ]);
      const lab = await LabModel.create({
        name: "Lab 301",
        location: "Tầng 3",
        capacity: 32,
      });
      const equipment = await EquipmentModel.create({
        name: "Máy chiếu",
        price: 1_000_000,
        available: 2,
        total: 2,
      });
      labId = lab.id;
      equipmentId = equipment.id;
      const date = addDays(todayInVietnam(), 1);
      input = {
        labId,
        date,
        slot: 1,
        purpose: "Thực hành",
        dueDate: date,
        items: [{ equipmentId, quantity: 2 }],
      };
    });

    afterAll(async () => {
      await mongoose.disconnect();
      await database?.stop();
    });

    it("giữ chỗ cho đúng một yêu cầu đồng thời và nhả chỗ khi từ chối", async () => {
      const results = await Promise.allSettled([
        createBooking(user, input),
        createBooking({ ...user, id: "member-2" }, input),
      ]);
      expect(
        results.filter((entry) => entry.status === "fulfilled"),
      ).toHaveLength(1);
      expect(
        results.filter((entry) => entry.status === "rejected"),
      ).toMatchObject([
        { reason: { message: "Ca này vừa được đặt. Hãy chọn ca khác." } },
      ]);
      const [booking] = await listBookings("all");
      expect(await listOccupied(input.date, input.date)).toEqual([
        { date: input.date, labId, slot: 1 },
      ]);
      await decideBooking(booking.id, "rejected");
      expect(await listOccupied(input.date, input.date)).toEqual([]);
      expect((await listBookings("all"))[0].loans[0].status).toBe("cancelled");
      await expect(createBooking(user, input)).resolves.toBeUndefined();
    });

    it("chỉ trả lịch sử theo chủ tài khoản khi lọc đơn cá nhân", async () => {
      const another = { ...user, id: "member-2", name: "Thành viên khác" };
      await createBooking(user, input);
      await createBooking(another, { ...input, slot: 2 });

      expect(
        (await listBookings({ userId: user.id })).map(
          (booking) => booking.userId,
        ),
      ).toEqual([user.id]);
      expect(
        (await listBookings({ userId: another.id })).map(
          (booking) => booking.userId,
        ),
      ).toEqual([another.id]);
      expect(await listBookings("all")).toHaveLength(2);
      expect(await listOccupied(input.date, input.date)).toEqual(
        expect.arrayContaining([
          { labId, date: input.date, slot: 1 },
          { labId, date: input.date, slot: 2 },
        ]),
      );
    });

    it("bàn giao đồng thời không làm tồn kho âm", async () => {
      await createBooking(user, input);
      await createBooking(user, { ...input, slot: 2 });
      const bookings = await listBookings({ userId: user.id });
      await Promise.all(
        bookings.map((booking) => decideBooking(booking.id, "approved")),
      );
      const results = await Promise.allSettled(
        bookings.map((booking) => handOut(booking.id, booking.loans[0].id)),
      );
      expect(
        results.filter((entry) => entry.status === "fulfilled"),
      ).toHaveLength(1);
      expect((await EquipmentModel.findById(equipmentId))?.available).toBe(0);
      const statuses = (await listBookings({ userId: user.id }))
        .map((booking) => booking.loans[0].status)
        .sort();
      expect(statuses).toEqual(["borrowed", "requested"]);
    });

    it("thu hồi một lần, cập nhật kho và ghi nhận khoản phạt", async () => {
      await createBooking(user, input);
      const [booking] = await listBookings("all");
      const loanId = booking.loans[0].id;
      await expect(handOut(booking.id, loanId)).rejects.toThrow("đơn đã duyệt");
      await decideBooking(booking.id, "approved");
      await handOut(booking.id, loanId);
      await expect(
        receive(booking.id, loanId, { damaged: 2, lost: 1 }),
      ).rejects.toThrow("vượt quá");
      await receive(booking.id, loanId, { damaged: 0, lost: 1 });
      await expect(
        receive(booking.id, loanId, { damaged: 0, lost: 1 }),
      ).rejects.toThrow("đã bàn giao");
      expect(await EquipmentModel.findById(equipmentId)).toMatchObject({
        available: 1,
        total: 1,
      });
      expect((await listBookings("all"))[0].loans[0]).toMatchObject({
        status: "returned",
        lost: 1,
        penalty: { amount: 1_000_000, paid: false },
      });
      await payPenalty(booking.id, loanId);
      expect((await listBookings("all"))[0].loans[0].penalty?.paid).toBe(true);
    });

    it("bảo vệ lịch sử khi xóa phòng hoặc thiết bị", async () => {
      await createBooking(user, input);
      await expect(deleteCatalogItem("room", labId)).rejects.toThrow(
        "đã có lịch sử",
      );
      await expect(deleteCatalogItem("equipment", equipmentId)).rejects.toThrow(
        "đã có lịch sử",
      );
      expect(await LabModel.exists({ _id: labId })).not.toBeNull();
      expect(await EquipmentModel.exists({ _id: equipmentId })).not.toBeNull();
    });

    it("không thể giảm tổng kho dưới số lượng đang mượn", async () => {
      await createBooking(user, input);
      const [booking] = await listBookings("all");
      await decideBooking(booking.id, "approved");
      await handOut(booking.id, booking.loans[0].id);
      await expect(
        saveEquipment(
          { name: "Máy chiếu", price: 1_000_000, total: 1 },
          equipmentId,
        ),
      ).rejects.toThrow("thấp hơn số đang cho mượn");
      await saveEquipment(
        { name: "Máy chiếu", price: 1_000_000, total: 3 },
        equipmentId,
      );
      expect(await EquipmentModel.findById(equipmentId)).toMatchObject({
        total: 3,
        available: 1,
      });
    });
  },
);
