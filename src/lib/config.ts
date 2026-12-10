export const databaseName = () => process.env.MONGODB_DB || "tlu_lab";

export function getDatabaseUri() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Thiếu MONGODB_URI.");
  return uri;
}

export function isConfigured() {
  return Boolean(
    process.env.MONGODB_URI &&
    (process.env.BETTER_AUTH_SECRET?.length ?? 0) >= 32,
  );
}
