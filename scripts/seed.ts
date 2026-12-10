import mongoose from "mongoose";
import { getAuth, getAuthClient } from "../src/lib/auth";
import { databaseName, isConfigured } from "../src/lib/config";
import { connectDatabase } from "../src/lib/database";
import { EquipmentModel, LabModel } from "../src/models/models";

async function seed() {
  const email = process.env.SEED_STAFF_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_STAFF_PASSWORD;
  if (!isConfigured() || !email || !password || password.length < 12) {
    throw new Error(
      "Đặt MONGODB_URI, BETTER_AUTH_SECRET, SEED_STAFF_EMAIL và SEED_STAFF_PASSWORD (từ 12 ký tự) trước khi tạo dữ liệu mẫu.",
    );
  }
  const client = getAuthClient();
  try {
    const users = client.db(databaseName()).collection("users");
    const existing = await users.findOne(
      { email },
      { projection: { isStaff: 1 } },
    );
    if (existing && existing.isStaff !== true) {
      throw new Error(
        "Email cán bộ đã được đăng ký. Hãy chọn email chưa được sử dụng.",
      );
    }
    if (!existing) {
      await getAuth().api.signUpEmail({
        body: { email, password, name: "Cán bộ phòng lab" },
      });
      await users.updateOne({ email }, { $set: { isStaff: true } });
    }

    await connectDatabase();
    const rooms = [
      {
        name: "Lab 301",
        location: "Tầng 3, khu A",
        capacity: 32,
        status: "active",
      },
      {
        name: "Lab 302",
        location: "Tầng 3, khu A",
        capacity: 24,
        status: "active",
      },
      {
        name: "Lab 405",
        location: "Tầng 4, khu A",
        capacity: 24,
        status: "maintenance",
      },
    ];
    const equipment = [
      { name: "Bộ Arduino Uno", price: 480_000, total: 10 },
      { name: "Máy chiếu", price: 8_500_000, total: 2 },
      { name: "Bộ cảm biến thực hành", price: 320_000, total: 15 },
    ];
    for (const room of rooms) {
      await LabModel.updateOne(
        { name: room.name },
        { $setOnInsert: room },
        { upsert: true },
      );
    }
    for (const item of equipment) {
      await EquipmentModel.updateOne(
        { name: item.name },
        { $setOnInsert: { ...item, available: item.total } },
        { upsert: true },
      );
    }
    console.log("Đã chuẩn bị phòng, thiết bị và tài khoản cán bộ.");
  } finally {
    await Promise.all([client.close(), mongoose.disconnect()]);
  }
}

seed().catch((error: unknown) => {
  if (
    error instanceof Error &&
    /^(Đặt MONGODB_URI|Email cán bộ)/.test(error.message)
  ) {
    console.error(error.message);
  } else {
    console.error(
      "Không tạo được dữ liệu mẫu. Kiểm tra kết nối MongoDB và biến môi trường.",
    );
  }
  process.exitCode = 1;
});
