"use client";

import { Button } from "antd";
import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="error-page">
      <h1>Chưa tải được dữ liệu</h1>
      <p>Kiểm tra kết nối hoặc thử lại sau.</p>
      <Button type="primary" onClick={reset}>
        Thử lại
      </Button>
      <Link href="/demo">Xem lịch mẫu</Link>
    </main>
  );
}
