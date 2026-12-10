import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decideBooking,
  deleteCatalogItem,
  handOut,
  payPenalty,
  receive,
  saveEquipment,
  saveRoom,
  submitBooking,
} from "@/app/actions";
import { currentUser } from "@/lib/session";
import * as labs from "@/services/labs";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ currentUser: vi.fn() }));
vi.mock("@/services/labs");

const recordId = "000000000000000000000001";
const booking = {
  labId: recordId,
  date: "2027-01-01",
  slot: 1,
  purpose: "Thực hành",
  items: [],
};
const member = {
  id: "member",
  name: "Thành viên thử",
  email: "member@example.test",
  emailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  isStaff: false,
  memberType: "student" as const,
};

afterEach(() => vi.resetAllMocks());

describe("Quyền gửi đơn", () => {
  it("cán bộ không thể tạo đơn cá nhân", async () => {
    vi.mocked(currentUser).mockResolvedValue({ ...member, isStaff: true });

    expect(await submitBooking(booking)).toEqual({
      error: "Đặt phòng dành cho sinh viên và giảng viên.",
    });
    expect(labs.createBooking).not.toHaveBeenCalled();
  });

  it.each(["student", "lecturer"] as const)(
    "cho vai trò %s gửi đơn bằng định danh phiên đăng nhập",
    async (memberType) => {
      const user = { ...member, memberType };
      vi.mocked(currentUser).mockResolvedValue(user);

      expect(
        await submitBooking({ ...booking, userId: "another-user" }),
      ).toEqual({
        error: null,
      });
      expect(labs.createBooking).toHaveBeenCalledWith(user, booking);
    },
  );

  it("yêu cầu phiên đăng nhập khi gửi đơn", async () => {
    vi.mocked(currentUser).mockResolvedValue(null);

    expect((await submitBooking(booking)).error).toContain("đăng nhập");
    expect(labs.createBooking).not.toHaveBeenCalled();
  });
});

describe("Quyền cán bộ", () => {
  it("chặn toàn bộ thao tác quản trị với tài khoản thường", async () => {
    vi.mocked(currentUser).mockResolvedValue(member);

    const results = await Promise.all([
      decideBooking(recordId, "approved"),
      handOut(recordId, recordId),
      receive(recordId, recordId, { damaged: 0, lost: 0 }),
      payPenalty(recordId, recordId),
      saveRoom({
        name: "Lab",
        location: "Tầng 3",
        capacity: 24,
        status: "active",
      }),
      saveEquipment({ name: "Máy chiếu", total: 1, price: 100_000 }),
      deleteCatalogItem("room", recordId),
    ]);

    expect(results).toEqual(
      Array.from({ length: 7 }, () => ({
        error: "Thao tác này dành cho cán bộ phòng lab.",
      })),
    );
    for (const operation of [
      labs.decideBooking,
      labs.handOut,
      labs.receive,
      labs.payPenalty,
      labs.saveRoom,
      labs.saveEquipment,
      labs.deleteCatalogItem,
    ]) {
      expect(operation).not.toHaveBeenCalled();
    }
  });

  it("cho cán bộ duyệt đơn", async () => {
    vi.mocked(currentUser).mockResolvedValue({ ...member, isStaff: true });

    expect(await decideBooking(recordId, "approved")).toEqual({ error: null });
    expect(labs.decideBooking).toHaveBeenCalledWith(recordId, "approved");
  });
});
