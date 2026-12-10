import { getAuth } from "@/lib/auth";
import { isConfigured } from "@/lib/config";

function handle(request: Request) {
  if (!isConfigured())
    return Response.json(
      { message: "Hệ thống chưa được cấu hình." },
      { status: 503 },
    );
  return getAuth().handler(request);
}

export { handle as GET, handle as POST };
