import mongoose from "mongoose";
import { BookingModel, EquipmentModel, LabModel } from "../models/models";
import { databaseName, getDatabaseUri } from "./config";

const databaseState = globalThis as typeof globalThis & {
  labConnection?: Promise<typeof mongoose>;
};

export function connectDatabase() {
  databaseState.labConnection ??= initializeDatabase().catch(
    (error: unknown) => {
      delete databaseState.labConnection;
      throw error;
    },
  );
  return databaseState.labConnection;
}

async function initializeDatabase() {
  await mongoose.connect(getDatabaseUri(), {
    dbName: databaseName(),
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5_000,
  });
  await Promise.all([
    LabModel.init(),
    EquipmentModel.init(),
    BookingModel.init(),
  ]);
  return mongoose;
}
