import { describe, expect, it } from "vitest";
import {
  addDays,
  calculatePenalty,
  hasSlotStarted,
  isIsoDate,
  todayInVietnam,
  validDueDate,
  weekStart,
} from "../src/services/rules";

describe("Ngày và ca theo giờ Việt Nam", () => {
  it("đổi ngày ở đúng nửa đêm Việt Nam", () => {
    expect(todayInVietnam(new Date("2026-12-09T17:00:00Z"))).toBe("2026-12-10");
  });
  it("đưa Chủ nhật về thứ Hai cùng tuần", () => {
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
  });
  it("cộng ngày qua năm mới", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it.each([
    ["2028-02-29", true],
    ["2026-02-29", false],
    ["2026-12-01", true],
    ["2026-12-1", false],
    ["2026-13-01", false],
  ])("kiểm tra ngày %s", (value, expected) => {
    expect(isIsoDate(value)).toBe(expected);
  });
  it("chặn ca đúng lúc bắt đầu", () => {
    expect(
      hasSlotStarted("2026-12-10", 1, new Date("2026-12-10T00:00:00Z")),
    ).toBe(true);
  });
  it("cho phép đặt trước giờ bắt đầu", () => {
    expect(
      hasSlotStarted("2026-12-10", 2, new Date("2026-12-10T02:39:59Z")),
    ).toBe(false);
  });
  it.each([
    ["2026-12-09", false],
    ["2026-12-10", true],
    ["2026-12-17", true],
    ["2026-12-18", false],
  ])("kiểm tra hạn trả %s", (dueDate, expected) => {
    expect(validDueDate("2026-12-10", dueDate)).toBe(expected);
  });
});

describe("Phí phạt", () => {
  const loan = { price: 101_001, quantity: 3, dueDate: "2026-12-10" };

  it("trả đúng hạn và nguyên vẹn có phí 0 đồng", () => {
    expect(
      calculatePenalty(loan, { date: "2026-12-10", damaged: 0, lost: 0 })
        .amount,
    ).toBe(0);
  });
  it("tính 5.000 đồng mỗi thiết bị mỗi ngày trễ", () => {
    expect(
      calculatePenalty(loan, { date: "2026-12-12", damaged: 0, lost: 0 })
        .amount,
    ).toBe(30_000);
  });
  it("gộp phí trễ, hỏng và mất, làm tròn đến đồng gần nhất", () => {
    expect(
      calculatePenalty(loan, { date: "2026-12-11", damaged: 1, lost: 1 }),
    ).toEqual({
      lateDays: 1,
      amount: 166_502,
    });
  });
});
