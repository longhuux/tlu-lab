import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { databaseName, getDatabaseUri } from "./config";

let auth: ReturnType<typeof createAuth> | undefined;

function createAuth() {
  const client = new MongoClient(getDatabaseUri(), {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5_000,
  });
  return {
    client,
    handler: betterAuth({
      database: mongodbAdapter(client.db(databaseName()), { client }),
      baseURL: process.env.BETTER_AUTH_URL,
      secret: process.env.BETTER_AUTH_SECRET,
      emailAndPassword: { enabled: true, minPasswordLength: 8 },
      user: {
        modelName: "users",
        additionalFields: {
          isStaff: {
            type: "boolean",
            required: false,
            input: false,
            defaultValue: false,
          },
          memberType: {
            type: ["student", "lecturer"],
            required: false,
            defaultValue: "student",
          },
        },
      },
    }),
  };
}

export function getAuth() {
  auth ??= createAuth();
  return auth.handler;
}

export function getAuthClient() {
  auth ??= createAuth();
  return auth.client;
}
