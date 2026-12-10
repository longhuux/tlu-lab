"use client";

import {
  Alert,
  App,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Select,
  Table,
  Tabs,
} from "antd";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  FlaskConical,
  History,
  MapPin,
  Package,
  Plus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { submitBooking } from "@/app/actions";
import type {
  Booking,
  Equipment,
  OccupiedSlot,
  Room,
} from "@/services/contracts";
import { addDays, hasSlotStarted, slots, type Slot } from "@/services/rules";
import { displayDate, displayMoney, Status } from "./presentation";

const weekdays = [
  "Thứ hai",
  "Thứ ba",
  "Thứ tư",
  "Thứ năm",
  "Thứ sáu",
  "Thứ bảy",
  "Chủ nhật",
];
type Selection = { lab: Room; date: string; slot: Slot };
type BookingValues = {
  purpose: string;
  dueDate: string;
  quantities?: Record<string, number>;
};

export function Schedule({
  rooms,
  equipment,
  occupied,
  bookings,
  start,
  today,
  now,
  audience,
}: {
  rooms: Room[];
  equipment: Equipment[];
  occupied: OccupiedSlot[];
  bookings: Booking[];
  start: string;
  today: string;
  now: number;
  audience: "member" | "staff" | "demo";
}) {
  const demo = audience === "demo";
  const canBook = audience === "member";
  const router = useRouter();
  const calendarRef = useRef<HTMLDivElement>(null);
  const { message } = App.useApp();
  const [labId, selectLab] = useState(
    rooms.find((room) => room.status === "active")?.id ?? rooms[0]?.id,
  );
  const [selection, setSelection] = useState<Selection>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const room = rooms.find((entry) => entry.id === labId) ?? rooms[0];
  const days = weekdays.map((day, index) => ({
    day,
    date: addDays(start, index),
  }));
  const lastDay = days[days.length - 1].date;
  const weekLabel = `${displayDate(start).slice(0, 5)} – ${displayDate(lastDay)}`;
  const occupiedSet = new Set(
    occupied
      .filter((record) => record.labId === room?.id)
      .map((record) => `${record.date}/${record.slot}`),
  );
  const availableCount = equipment.filter((item) => item.available > 0).length;

  useLayoutEffect(() => {
    const scroller = calendarRef.current;
    if (!scroller) return;
    scroller.scrollLeft = 0;
    if (scroller.scrollWidth <= scroller.clientWidth) return;
    const todayHeader = scroller.querySelector("thead .today-column");
    const slotHeader = scroller.querySelector("thead th:first-child");
    if (todayHeader && slotHeader) {
      scroller.scrollLeft =
        todayHeader.getBoundingClientRect().left -
        slotHeader.getBoundingClientRect().right;
    }
  }, [start, room?.id]);

  function moveWeek(week?: string) {
    startNavigation(() =>
      router.replace(`${demo ? "/demo" : "/"}${week ? `?week=${week}` : ""}`, {
        scroll: false,
      }),
    );
  }

  function open(date: string, slot: Slot) {
    if (!room || audience === "staff") return;
    setError(undefined);
    setSelection({ lab: room, date, slot });
    setDrawerOpen(true);
  }

  async function reserve(values: BookingValues) {
    if (!selection || !canBook) return;
    setError(undefined);
    setSaving(true);
    try {
      const items = Object.entries(values.quantities ?? {})
        .filter(([, quantity]) => quantity > 0)
        .map(([equipmentId, quantity]) => ({ equipmentId, quantity }));
      const result = await submitBooking({
        labId: selection.lab.id,
        date: selection.date,
        slot: selection.slot,
        purpose: values.purpose,
        items,
        dueDate: items.length ? values.dueDate || selection.date : undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setDrawerOpen(false);
      message.success("Đã gửi yêu cầu đặt phòng.");
    } catch {
      setError("Không gửi được yêu cầu. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  const calendar = (
    <>
      <section className="schedule-panel" aria-labelledby="calendar-title">
        <div className="calendar-header">
          <div className="calendar-title">
            <CalendarDays size={20} aria-hidden />
            <div>
              <h2 id="calendar-title">Lịch theo tuần</h2>
              <p aria-live="polite">{weekLabel}</p>
            </div>
          </div>
          <div className="calendar-controls">
            <Select
              aria-label="Phòng thực hành"
              value={room?.id}
              onChange={selectLab}
              className="room-select"
              placeholder="Chọn phòng"
              options={rooms.map((entry) => ({
                value: entry.id,
                label: entry.name,
              }))}
            />
            <div className="week-controls" aria-label="Chuyển tuần">
              <Button
                icon={<ArrowLeft size={16} />}
                aria-label="Tuần trước"
                onClick={() => moveWeek(addDays(start, -7))}
                disabled={navigating}
              />
              <Button onClick={() => moveWeek()} disabled={navigating}>
                Hôm nay
              </Button>
              <Button
                icon={<ArrowRight size={16} />}
                aria-label="Tuần sau"
                onClick={() => moveWeek(addDays(start, 7))}
                disabled={navigating}
              />
            </div>
          </div>
        </div>
        {room ? (
          <>
            <div
              className="calendar-scroll"
              ref={calendarRef}
              tabIndex={0}
              role="region"
              aria-label="Các ca thực hành trong tuần"
            >
              <table className="calendar">
                <thead>
                  <tr>
                    <th scope="col">Ca học</th>
                    {days.map(({ day, date }) => (
                      <th
                        scope="col"
                        key={date}
                        className={date === today ? "today-column" : undefined}
                      >
                        <span className="weekday">{day}</span>
                        <strong>{displayDate(date).slice(0, 5)}</strong>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slots.map((slot) => (
                    <tr key={slot.id}>
                      <th scope="row">
                        <strong>Ca {slot.id}</strong>
                        <time>
                          {slot.start} – {slot.end}
                        </time>
                      </th>
                      {days.map(({ date, day }) => {
                        const booked = occupiedSet.has(`${date}/${slot.id}`);
                        const past = hasSlotStarted(
                          date,
                          slot.id,
                          new Date(now),
                        );
                        const unavailable = room.status === "maintenance";
                        return (
                          <td
                            key={date}
                            className={
                              date === today ? "today-column" : undefined
                            }
                          >
                            {unavailable || booked || past ? (
                              <span
                                className={
                                  booked ? "slot slot-booked" : "slot slot-off"
                                }
                              >
                                {unavailable
                                  ? "Bảo trì"
                                  : booked
                                    ? "Đã đặt"
                                    : "Đã qua"}
                              </span>
                            ) : audience === "staff" ? (
                              <span className="slot slot-open">Trống</span>
                            ) : (
                              <button
                                className="slot slot-open"
                                type="button"
                                onClick={() => open(date, slot.id)}
                                aria-label={`Đặt ca ${slot.id}, ${day} ${displayDate(date)}`}
                              >
                                <Plus size={14} aria-hidden />{" "}
                                <span>Trống</span>
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="calendar-scroll-hint">
              Cuộn ngang để xem các ngày khác.
            </p>
            <div className="calendar-footer">
              <div className="room-facts">
                <MapPin size={16} /> {room.location}
                <Users size={16} /> {room.capacity} chỗ
              </div>
              <span className="zone">
                <Clock3 size={15} /> Giờ Việt Nam (UTC+7)
              </span>
            </div>
          </>
        ) : (
          <Empty
            className="empty-space"
            description="Chưa có phòng thực hành."
          />
        )}
      </section>
      {room?.status === "maintenance" && (
        <Alert
          className="page-alert"
          type="warning"
          showIcon
          title="Phòng đang bảo trì. Hãy chọn phòng khác."
        />
      )}
    </>
  );

  const catalog = (
    <section className="data-panel" aria-label="Thiết bị">
      <div className="data-heading">
        <h2>Thiết bị dùng chung</h2>
        <p>{availableCount} loại đang có trong kho</p>
      </div>
      <Table<Equipment>
        dataSource={equipment}
        rowKey="id"
        pagination={false}
        scroll={{ x: 520 }}
        locale={{ emptyText: "Chưa có thiết bị." }}
        columns={[
          { title: "Thiết bị", dataIndex: "name" },
          { title: "Sẵn sàng", dataIndex: "available", align: "right" },
          { title: "Tổng số", dataIndex: "total", align: "right" },
          {
            title: "Giá trị",
            dataIndex: "price",
            align: "right",
            render: displayMoney,
          },
        ]}
      />
    </section>
  );

  return (
    <>
      <section className="page-intro">
        <div>
          <h1>Phòng thực hành</h1>
          <p>
            {audience === "staff"
              ? "Xem lịch sử dụng theo phòng và ca."
              : "Chọn phòng và ca còn trống để gửi yêu cầu đặt lịch."}
          </p>
        </div>
        <div className="intro-icon" aria-hidden>
          <FlaskConical size={35} strokeWidth={1.5} />
        </div>
      </section>
      {demo && (
        <Alert
          className="page-alert"
          type="info"
          showIcon
          title="Lịch mẫu"
          description="Bạn có thể xem phòng và thiết bị. Đăng nhập vào hệ thống đã cấu hình để gửi yêu cầu."
        />
      )}
      <Tabs
        className="workspace-tabs"
        defaultActiveKey="calendar"
        items={[
          {
            key: "calendar",
            label: (
              <span>
                <CalendarDays size={17} /> Lịch đặt phòng
              </span>
            ),
            children: calendar,
          },
          {
            key: "equipment",
            label: (
              <span>
                <Package size={17} /> Thiết bị
              </span>
            ),
            children: catalog,
          },
          ...(canBook
            ? [
                {
                  key: "history",
                  label: (
                    <span>
                      <History size={17} /> Đơn của tôi
                    </span>
                  ),
                  children: <HistoryTable bookings={bookings} />,
                },
              ]
            : []),
        ]}
      />
      <Drawer
        title="Đặt phòng thực hành"
        open={drawerOpen}
        size={500}
        destroyOnHidden
        onClose={() => {
          if (!saving) setDrawerOpen(false);
        }}
      >
        {selection && (
          <>
            <p className="drawer-context">
              <strong>{selection.lab.name}</strong> ·{" "}
              {displayDate(selection.date)} · Ca {selection.slot}
            </p>
            {demo && (
              <Alert
                type="info"
                showIcon
                title="Bạn đang xem lịch mẫu."
                className="page-alert"
              />
            )}
            {error && (
              <Alert
                type="error"
                showIcon
                title={error}
                className="page-alert"
              />
            )}
            <Form<BookingValues>
              layout="vertical"
              name="booking"
              onFinish={reserve}
              disabled={demo || saving}
            >
              <Form.Item
                name="purpose"
                label="Mục đích sử dụng"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Nhập mục đích sử dụng.",
                  },
                ]}
              >
                <Input.TextArea rows={3} maxLength={500} />
              </Form.Item>
              {equipment.length > 0 && (
                <fieldset className="loan-fields">
                  <legend>Thiết bị mượn kèm</legend>
                  {equipment
                    .filter((item) => item.total > 0)
                    .map((item) => (
                      <Form.Item
                        key={item.id}
                        name={["quantities", item.id]}
                        label={`${item.name} (sẵn sàng: ${item.available})`}
                      >
                        <InputNumber
                          min={0}
                          max={item.total}
                          precision={0}
                          placeholder="0"
                        />
                      </Form.Item>
                    ))}
                  <Form.Item
                    name="dueDate"
                    label="Hạn trả thiết bị"
                    initialValue={selection.date}
                    extra="Tối đa 7 ngày kể từ ngày đặt phòng."
                  >
                    <Input
                      type="date"
                      min={selection.date}
                      max={addDays(selection.date, 7)}
                    />
                  </Form.Item>
                </fieldset>
              )}
              {demo ? (
                <Link href="/">Về trang đăng nhập</Link>
              ) : (
                <Button type="primary" htmlType="submit" loading={saving}>
                  Gửi yêu cầu đặt phòng
                </Button>
              )}
            </Form>
          </>
        )}
      </Drawer>
    </>
  );
}

function HistoryTable({ bookings }: { bookings: Booking[] }) {
  return (
    <section className="data-panel" aria-label="Lịch sử đặt phòng">
      <div className="data-heading">
        <h2>Đơn của tôi</h2>
        <p>Theo dõi trạng thái, thiết bị và phí phạt.</p>
      </div>
      <Table<Booking>
        rowKey="id"
        dataSource={bookings}
        scroll={{ x: 650 }}
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        locale={{ emptyText: "Bạn chưa gửi yêu cầu đặt phòng." }}
        expandable={{
          rowExpandable: (record) => record.loans.length > 0,
          expandedRowRender: (record) => (
            <ul className="history-loans">
              {record.loans.map((loan) => (
                <li key={loan.id}>
                  <strong>
                    {loan.name} × {loan.quantity}
                  </strong>
                  <Status value={loan.status} />
                  <span>Hạn trả {displayDate(loan.dueDate)}</span>
                  {loan.penalty && (
                    <span>
                      {displayMoney(loan.penalty.amount)} ·{" "}
                      {loan.penalty.paid ? "Đã nộp" : "Chưa nộp"}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ),
        }}
        columns={[
          { title: "Phòng", dataIndex: "labName" },
          {
            title: "Ngày và ca",
            render: (_, record) =>
              `${displayDate(record.date)} · Ca ${record.slot}`,
          },
          { title: "Mục đích", dataIndex: "purpose" },
          {
            title: "Trạng thái",
            dataIndex: "status",
            render: (status: Booking["status"]) => <Status value={status} />,
          },
        ]}
      />
    </section>
  );
}
