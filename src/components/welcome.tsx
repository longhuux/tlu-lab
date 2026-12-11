"use client";

import { Alert, Button, Form, Input, Select } from "antd";
import { ArrowRight, CalendarDays, FlaskConical } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { slots } from "@/services/rules";
import { BrandLogo } from "./brand";

type Credentials = {
  name?: string;
  email: string;
  password: string;
  memberType?: "student" | "lecturer";
};

export function Welcome({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [signUp, setSignUp] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showMicrosoftNotice, setShowMicrosoftNotice] = useState(false);

  async function authenticate(values: Credentials) {
    setPending(true);
    setError("");
    try {
      const credentials = {
        email: values.email.trim(),
        password: values.password,
      };
      const response = signUp
        ? await authClient.signUp.email({
            ...credentials,
            name: values.name?.trim() || "",
            memberType: values.memberType,
          })
        : await authClient.signIn.email(credentials);
      if (response.error) {
        setError(
          signUp
            ? "Không tạo được tài khoản. Hãy kiểm tra email hoặc thử đăng nhập."
            : "Không đăng nhập được. Hãy kiểm tra email và mật khẩu.",
        );
        return;
      }
      router.refresh();
    } catch {
      setError("Không kết nối được hệ thống. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main" className="welcome">
      <div className="welcome-content">
        <BrandLogo />
        <div className="welcome-form">
          <h1>{signUp ? "Tạo tài khoản" : "Đăng nhập TLU Lab"}</h1>
          <p>Đặt phòng thực hành và theo dõi thiết bị bạn đã mượn.</p>
          {!configured && (
            <Alert
              type="info"
              showIcon
              title="Hệ thống chưa kết nối cơ sở dữ liệu."
            />
          )}
          {error && <Alert type="error" showIcon title={error} />}
          <Form
            key={String(signUp)}
            layout="vertical"
            name={signUp ? "sign-up" : "sign-in"}
            onFinish={authenticate}
            disabled={!configured}
            initialValues={{ memberType: "student" }}
          >
            {signUp && (
              <>
                <Form.Item
                  name="name"
                  label="Họ và tên"
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: "Nhập họ và tên.",
                    },
                  ]}
                >
                  <Input autoComplete="name" maxLength={100} />
                </Form.Item>
                <Form.Item name="memberType" label="Vai trò đăng ký">
                  <Select
                    options={[
                      { value: "student", label: "Sinh viên" },
                      { value: "lecturer", label: "Giảng viên" },
                    ]}
                  />
                </Form.Item>
              </>
            )}
            <Form.Item
              name="email"
              label="Email"
              rules={[
                {
                  type: "email",
                  required: true,
                  message: "Nhập địa chỉ email hợp lệ.",
                },
              ]}
            >
              <Input type="email" autoComplete="username" />
            </Form.Item>
            <Form.Item
              name="password"
              label="Mật khẩu"
              rules={[
                {
                  required: true,
                  min: signUp ? 8 : 1,
                  message: signUp ? "Nhập ít nhất 8 ký tự." : "Nhập mật khẩu.",
                },
              ]}
            >
              <Input.Password
                autoComplete={signUp ? "new-password" : "current-password"}
              />
            </Form.Item>
            <Button
              block
              type="primary"
              htmlType="submit"
              size="large"
              loading={pending}
              icon={<ArrowRight size={17} />}
              iconPlacement="end"
            >
              {signUp ? "Tạo tài khoản" : "Đăng nhập"}
            </Button>
          </Form>
          {!signUp && (
            <div className="microsoft-sign-in">
              <Button
                block
                size="large"
                htmlType="button"
                aria-controls="microsoft-sign-in-status"
                onClick={() => setShowMicrosoftNotice(true)}
                icon={
                  <Image
                    src="/brand/microsoft.png"
                    alt=""
                    width={21}
                    height={21}
                    unoptimized
                  />
                }
              >
                Đăng nhập bằng Microsoft
              </Button>
              <div id="microsoft-sign-in-status" role="status">
                {showMicrosoftNotice && (
                  <Alert
                    role="presentation"
                    type="info"
                    showIcon
                    title="Tính năng đang phát triển"
                  />
                )}
              </div>
            </div>
          )}
          {configured && (
            <p className="auth-switch">
              {signUp ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
              <Button
                type="link"
                onClick={() => {
                  setSignUp(!signUp);
                  setError("");
                }}
                disabled={pending}
              >
                {signUp ? "Đăng nhập" : "Đăng ký"}
              </Button>
            </p>
          )}
          {/* <Link href="/demo" className="demo-link">
            <CalendarDays size={17} /> Xem lịch mẫu <ArrowRight size={15} />
          </Link> */}
        </div>
        <span className="welcome-footer">Hệ thống quản lý phòng thực hành</span>
      </div>
      <aside className="welcome-brand" aria-label="Các ca thực hành">
        <div className="brand-schedule">
          <FlaskConical size={28} strokeWidth={1.6} />
          <h2>
            Lịch phòng
            <br />
            thực hành
          </h2>
          <div className="brand-slots">
            {slots.map((slot) => (
              <div key={slot.id}>
                <span>Ca {slot.id}</span>
                <span>
                  {slot.start} – {slot.end}
                </span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </main>
  );
}
