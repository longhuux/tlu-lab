"use client";

import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from "antd";
import {
  Box,
  ClipboardCheck,
  DoorOpen,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import {
  decideBooking,
  deleteCatalogItem,
  handOut,
  payPenalty,
  receive,
  saveEquipment,
  saveRoom,
} from "@/app/actions";
import type { Booking, Equipment, Loan, Room } from "@/services/contracts";
import { displayDate, displayMoney, Status } from "./presentation";

type Task = () => Promise<{ error: string | null }>;
type Editor =
  { kind: "room"; room?: Room } | { kind: "equipment"; equipment?: Equipment };
type LoanRow = { booking: Booking; loan: Loan };
type ReturnValues = { damaged: number; lost: number };

export function AdminConsole({
  rooms,
  equipment,
  bookings,
}: {
  rooms: Room[];
  equipment: Equipment[];
  bookings: Booking[];
}) {
  const { message } = App.useApp();
  const [editor, setEditor] = useState<Editor>();
  const [returning, setReturning] = useState<LoanRow>();
  const [busy, setBusy] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const loans: LoanRow[] = bookings.flatMap((booking) =>
    booking.loans.map((loan) => ({ booking, loan })),
  );
  const activeLoans = loans.filter(
    ({ booking, loan }) =>
      booking.status === "approved" && loan.status !== "cancelled",
  );
  const penalties = loans.filter(({ loan }) => loan.penalty);
  const pending = bookings.filter(
    (booking) => booking.status === "pending",
  ).length;
  const outstanding = penalties.reduce(
    (acc, { loan }) =>
      acc + (loan.penalty?.paid ? 0 : (loan.penalty?.amount ?? 0)),
    0,
  );

  async function run(
    key: string,
    task: Task,
    success: string,
    onSuccess?: () => void,
  ) {
    setBusy(key);
    setFormError(undefined);
    try {
      const result = await task();
      if (result.error) {
        if (onSuccess) setFormError(result.error);
        else message.error(result.error);
        return;
      }
      onSuccess?.();
      message.success(success);
    } catch {
      if (onSuccess) setFormError("Không lưu được thay đổi. Vui lòng thử lại.");
      else message.error("Không lưu được thay đổi. Vui lòng thử lại.");
    } finally {
      setBusy(undefined);
    }
  }

  function edit(value: Editor) {
    setFormError(undefined);
    setEditor(value);
  }

  function openReturn(value: LoanRow) {
    setFormError(undefined);
    setReturning(value);
  }

  const pagination = { pageSize: 10, hideOnSinglePage: true };
  const requests = (
    <div className="data-panel">
      <div className="data-heading">
        <h2>Yêu cầu đặt phòng</h2>
        <p>Kiểm tra thông tin trước khi duyệt hoặc từ chối.</p>
      </div>
      <Table<Booking>
        rowKey="id"
        dataSource={bookings}
        pagination={pagination}
        scroll={{ x: 860 }}
        locale={{ emptyText: "Chưa có yêu cầu đặt phòng." }}
        columns={[
          {
            title: "Người đặt",
            render: (_, record) => (
              <>
                <strong>{record.memberName}</strong>
                <div className="meta">{record.memberEmail}</div>
              </>
            ),
          },
          {
            title: "Lịch",
            render: (_, record) => (
              <>
                <strong>{record.labName}</strong>
                <div className="meta">
                  {displayDate(record.date)} · Ca {record.slot}
                </div>
              </>
            ),
          },
          { title: "Mục đích", dataIndex: "purpose", width: 230 },
          {
            title: "Trạng thái",
            dataIndex: "status",
            render: (status: Booking["status"]) => <Status value={status} />,
          },
          {
            title: "Thao tác",
            width: 190,
            render: (_, record) =>
              record.status === "pending" && (
                <Space wrap>
                  <Button
                    loading={busy === record.id}
                    disabled={Boolean(busy)}
                    type="primary"
                    size="small"
                    onClick={() =>
                      run(
                        record.id,
                        () => decideBooking(record.id, "approved"),
                        "Đã duyệt yêu cầu.",
                      )
                    }
                  >
                    Duyệt
                  </Button>
                  <Popconfirm
                    title="Từ chối và mở lại ca này?"
                    okText="Từ chối"
                    cancelText="Quay lại"
                    onConfirm={() =>
                      run(
                        record.id,
                        () => decideBooking(record.id, "rejected"),
                        "Đã từ chối yêu cầu.",
                      )
                    }
                  >
                    <Button size="small" danger disabled={Boolean(busy)}>
                      Từ chối
                    </Button>
                  </Popconfirm>
                </Space>
              ),
          },
        ]}
      />
    </div>
  );

  const handovers = (
    <div className="data-panel">
      <div className="data-heading">
        <h2>Bàn giao và thu hồi</h2>
        <p>Thiết bị mượn kèm các đơn đã duyệt.</p>
      </div>
      <Table<LoanRow>
        rowKey={({ loan }) => loan.id}
        dataSource={activeLoans}
        pagination={pagination}
        scroll={{ x: 800 }}
        locale={{ emptyText: "Chưa có thiết bị cần bàn giao hoặc thu hồi." }}
        columns={[
          {
            title: "Thiết bị",
            render: (_, { loan }) => (
              <strong>
                {loan.name} × {loan.quantity}
              </strong>
            ),
          },
          {
            title: "Người mượn",
            render: (_, { booking }) => booking.memberName,
          },
          {
            title: "Hạn trả",
            render: (_, { loan }) => displayDate(loan.dueDate),
          },
          {
            title: "Trạng thái",
            render: (_, { loan }) => <Status value={loan.status} />,
          },
          {
            title: "Thao tác",
            render: (_, row) =>
              row.loan.status === "requested" ? (
                <Button
                  type="primary"
                  size="small"
                  loading={busy === row.loan.id}
                  disabled={Boolean(busy)}
                  onClick={() =>
                    run(
                      row.loan.id,
                      () => handOut(row.booking.id, row.loan.id),
                      "Đã bàn giao thiết bị.",
                    )
                  }
                >
                  Bàn giao
                </Button>
              ) : row.loan.status === "borrowed" ? (
                <Button
                  size="small"
                  disabled={Boolean(busy)}
                  onClick={() => openReturn(row)}
                >
                  Thu hồi
                </Button>
              ) : row.loan.returnedDate ? (
                displayDate(row.loan.returnedDate)
              ) : null,
          },
        ]}
      />
    </div>
  );

  const fines = (
    <div className="data-panel">
      <div className="data-heading">
        <h2>Phí phạt</h2>
        <p>Tổng chưa nộp {displayMoney(outstanding)}</p>
      </div>
      <Table<LoanRow>
        rowKey={({ loan }) => loan.id}
        dataSource={penalties}
        pagination={pagination}
        scroll={{ x: 760 }}
        locale={{ emptyText: "Chưa phát sinh phí phạt." }}
        columns={[
          {
            title: "Người mượn",
            render: (_, { booking }) => booking.memberName,
          },
          { title: "Thiết bị", render: (_, { loan }) => loan.name },
          {
            title: "Lý do",
            render: (_, { loan }) =>
              [
                loan.penalty?.lateDays
                  ? `Trễ ${loan.penalty.lateDays} ngày`
                  : "",
                loan.damaged ? `Hỏng ${loan.damaged}` : "",
                loan.lost ? `Mất ${loan.lost}` : "",
              ]
                .filter(Boolean)
                .join(", "),
          },
          {
            title: "Mức phí",
            align: "right",
            render: (_, { loan }) => displayMoney(loan.penalty?.amount ?? 0),
          },
          {
            title: "Trạng thái",
            render: (_, { loan, booking }) =>
              loan.penalty?.paid ? (
                <Tag color="green">Đã nộp</Tag>
              ) : (
                <Popconfirm
                  title="Xác nhận đã thu phí?"
                  okText="Xác nhận"
                  cancelText="Quay lại"
                  onConfirm={() =>
                    run(
                      loan.id,
                      () => payPenalty(booking.id, loan.id),
                      "Đã xác nhận nộp phí.",
                    )
                  }
                >
                  <Button
                    size="small"
                    loading={busy === loan.id}
                    disabled={Boolean(busy)}
                  >
                    Xác nhận thu
                  </Button>
                </Popconfirm>
              ),
          },
        ]}
      />
    </div>
  );

  function catalogActions(
    kind: "room" | "equipment",
    id: string,
    openEditor: () => void,
  ) {
    return (
      <Space wrap>
        <Button size="small" disabled={Boolean(busy)} onClick={openEditor}>
          Sửa
        </Button>
        <Popconfirm
          title="Xóa mục này?"
          okText="Xóa"
          cancelText="Quay lại"
          onConfirm={() =>
            run(id, () => deleteCatalogItem(kind, id), "Đã xóa.")
          }
        >
          <Button
            size="small"
            danger
            loading={busy === id}
            disabled={Boolean(busy)}
          >
            Xóa
          </Button>
        </Popconfirm>
      </Space>
    );
  }

  const roomTable = (
    <div className="data-panel">
      <div className="data-heading data-heading-action">
        <h2>Phòng thực hành</h2>
        <Button
          type="primary"
          icon={<Plus size={17} />}
          onClick={() => edit({ kind: "room" })}
        >
          Thêm phòng
        </Button>
      </div>
      <Table<Room>
        rowKey="id"
        dataSource={rooms}
        pagination={pagination}
        scroll={{ x: 650 }}
        locale={{ emptyText: "Chưa có phòng thực hành." }}
        columns={[
          { title: "Tên phòng", dataIndex: "name" },
          { title: "Vị trí", dataIndex: "location" },
          { title: "Sức chứa", dataIndex: "capacity", align: "right" },
          {
            title: "Trạng thái",
            render: (_, room) =>
              room.status === "active" ? (
                <Tag color="green">Hoạt động</Tag>
              ) : (
                <Tag color="gold">Bảo trì</Tag>
              ),
          },
          {
            title: "Thao tác",
            render: (_, room) =>
              catalogActions("room", room.id, () =>
                edit({ kind: "room", room }),
              ),
          },
        ]}
      />
    </div>
  );

  const equipmentTable = (
    <div className="data-panel">
      <div className="data-heading data-heading-action">
        <h2>Kho thiết bị</h2>
        <Button
          type="primary"
          icon={<Plus size={17} />}
          onClick={() => edit({ kind: "equipment" })}
        >
          Thêm thiết bị
        </Button>
      </div>
      <Table<Equipment>
        rowKey="id"
        dataSource={equipment}
        pagination={pagination}
        scroll={{ x: 650 }}
        locale={{ emptyText: "Chưa có thiết bị." }}
        columns={[
          { title: "Tên thiết bị", dataIndex: "name" },
          { title: "Sẵn sàng", dataIndex: "available", align: "right" },
          { title: "Tổng số", dataIndex: "total", align: "right" },
          {
            title: "Giá trị",
            dataIndex: "price",
            align: "right",
            render: displayMoney,
          },
          {
            title: "Thao tác",
            render: (_, equipment) =>
              catalogActions("equipment", equipment.id, () =>
                edit({ kind: "equipment", equipment }),
              ),
          },
        ]}
      />
    </div>
  );

  return (
    <>
      <section className="page-intro">
        <div>
          <h1>Quản trị phòng lab</h1>
          <p>Duyệt đơn, bàn giao và theo dõi thiết bị trong kho.</p>
        </div>
        <div className="intro-icon" aria-hidden>
          <Settings size={35} strokeWidth={1.5} />
        </div>
      </section>
      <dl className="admin-summary">
        <div>
          <dt>Đơn chờ duyệt</dt>
          <dd>{pending}</dd>
        </div>
        <div>
          <dt>Dòng thiết bị đang mượn</dt>
          <dd>
            {loans.filter(({ loan }) => loan.status === "borrowed").length}
          </dd>
        </div>
        <div>
          <dt>Phí phạt chưa nộp</dt>
          <dd>{displayMoney(outstanding)}</dd>
        </div>
      </dl>
      <Tabs
        className="workspace-tabs"
        defaultActiveKey="requests"
        items={[
          {
            key: "requests",
            label: (
              <span>
                <ClipboardCheck size={17} /> Yêu cầu
              </span>
            ),
            children: requests,
          },
          {
            key: "handovers",
            label: (
              <span>
                <Box size={17} /> Bàn giao và thu hồi
              </span>
            ),
            children: handovers,
          },
          {
            key: "rooms",
            label: (
              <span>
                <DoorOpen size={17} /> Phòng
              </span>
            ),
            children: roomTable,
          },
          {
            key: "equipment",
            label: (
              <span>
                <Box size={17} /> Kho thiết bị
              </span>
            ),
            children: equipmentTable,
          },
          {
            key: "fees",
            label: (
              <span>
                <Wallet size={17} /> Phí phạt
              </span>
            ),
            children: fines,
          },
        ]}
      />
      <Modal
        title={
          editor?.kind === "room"
            ? editor.room
              ? "Sửa phòng"
              : "Thêm phòng"
            : editor?.equipment
              ? "Sửa thiết bị"
              : "Thêm thiết bị"
        }
        open={Boolean(editor)}
        onCancel={() => {
          if (!busy) setEditor(undefined);
        }}
        footer={null}
        destroyOnHidden
      >
        {formError && (
          <Alert
            className="page-alert"
            title={formError}
            type="error"
            showIcon
          />
        )}
        {editor?.kind === "room" && (
          <Form<Omit<Room, "id">>
            layout="vertical"
            initialValues={editor.room ?? { status: "active" }}
            disabled={Boolean(busy)}
            onFinish={(values) =>
              run(
                "editor",
                () => saveRoom(values, editor.room?.id),
                "Đã lưu phòng.",
                () => setEditor(undefined),
              )
            }
          >
            <Form.Item
              name="name"
              label="Tên phòng"
              rules={[{ required: true }]}
            >
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item
              name="location"
              label="Vị trí"
              rules={[{ required: true }]}
            >
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item
              name="capacity"
              label="Sức chứa"
              rules={[{ required: true }]}
            >
              <InputNumber min={1} precision={0} />
            </Form.Item>
            <Form.Item name="status" label="Trạng thái">
              <Select
                options={[
                  { value: "active", label: "Hoạt động" },
                  { value: "maintenance", label: "Bảo trì" },
                ]}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy === "editor"}
            >
              Lưu phòng
            </Button>
          </Form>
        )}
        {editor?.kind === "equipment" && (
          <Form<Omit<Equipment, "id" | "available">>
            layout="vertical"
            initialValues={editor.equipment}
            disabled={Boolean(busy)}
            onFinish={(values) =>
              run(
                "editor",
                () => saveEquipment(values, editor.equipment?.id),
                "Đã lưu thiết bị.",
                () => setEditor(undefined),
              )
            }
          >
            <Form.Item
              name="name"
              label="Tên thiết bị"
              rules={[{ required: true }]}
            >
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item
              name="total"
              label="Tổng số"
              rules={[{ required: true }]}
            >
              <InputNumber min={0} precision={0} />
            </Form.Item>
            <Form.Item
              name="price"
              label="Giá trị (đồng)"
              rules={[{ required: true }]}
            >
              <InputNumber min={0} precision={0} />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy === "editor"}
            >
              Lưu thiết bị
            </Button>
          </Form>
        )}
      </Modal>
      <Modal
        title="Thu hồi thiết bị"
        open={Boolean(returning)}
        footer={null}
        destroyOnHidden
        onCancel={() => {
          if (!busy) setReturning(undefined);
        }}
      >
        {returning && (
          <>
            <p className="drawer-context">
              {returning.loan.name} × {returning.loan.quantity}
            </p>
            {formError && (
              <Alert
                className="page-alert"
                title={formError}
                type="error"
                showIcon
              />
            )}
            <Form<ReturnValues>
              layout="vertical"
              initialValues={{ damaged: 0, lost: 0 }}
              disabled={Boolean(busy)}
              onFinish={(values) =>
                run(
                  "return",
                  () =>
                    receive(returning.booking.id, returning.loan.id, values),
                  "Đã thu hồi thiết bị.",
                  () => setReturning(undefined),
                )
              }
            >
              <Form.Item
                name="damaged"
                label="Số hỏng"
                rules={[{ required: true }]}
              >
                <InputNumber
                  min={0}
                  max={returning.loan.quantity}
                  precision={0}
                />
              </Form.Item>
              <Form.Item
                name="lost"
                label="Số mất"
                rules={[{ required: true }]}
              >
                <InputNumber
                  min={0}
                  max={returning.loan.quantity}
                  precision={0}
                />
              </Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                loading={busy === "return"}
              >
                Xác nhận thu hồi
              </Button>
            </Form>
          </>
        )}
      </Modal>
    </>
  );
}
