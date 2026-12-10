import { Tag } from "antd";
import type { BookingStatus, LoanStatus } from "@/services/contracts";

const statuses: Record<
  BookingStatus | LoanStatus,
  { label: string; color?: string }
> = {
  pending: { label: "Chờ duyệt", color: "gold" },
  approved: { label: "Đã duyệt", color: "green" },
  rejected: { label: "Từ chối", color: "red" },
  requested: { label: "Chờ bàn giao", color: "gold" },
  borrowed: { label: "Đang mượn", color: "blue" },
  returned: { label: "Đã trả", color: "green" },
  cancelled: { label: "Đã hủy" },
};

export function Status({ value }: { value: BookingStatus | LoanStatus }) {
  const { label, color } = statuses[value];
  return <Tag color={color}>{label}</Tag>;
}

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const moneyFormat = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});

export function displayDate(date: string) {
  return dateFormat.format(new Date(date));
}

export function displayMoney(amount: number) {
  return moneyFormat.format(amount);
}
