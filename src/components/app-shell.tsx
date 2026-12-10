"use client";

import { App, Button } from "antd";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import { BrandLogo } from "./brand";

export function AppShell({
  children,
  name,
  staff,
  section = "schedule",
}: {
  children: ReactNode;
  name?: string;
  staff?: boolean;
  section?: "schedule" | "admin";
}) {
  const router = useRouter();
  const { message } = App.useApp();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      const response = await authClient.signOut();
      if (response.error) throw new Error();
      router.replace("/");
      router.refresh();
    } catch {
      message.error("Không đăng xuất được. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="header-brand">
            <BrandLogo />
            <span className="product-name">
              TLU<span> Lab</span>
            </span>
          </div>
          {name && (
            <nav className="nav" aria-label="Điều hướng chính">
              <Link
                href="/"
                aria-current={section === "schedule" ? "page" : undefined}
              >
                Phòng thực hành
              </Link>
              {staff && (
                <Link
                  href="/admin"
                  aria-current={section === "admin" ? "page" : undefined}
                >
                  Quản trị
                </Link>
              )}
            </nav>
          )}
          <div className="header-user">
            {name ? (
              <>
                <span className="user-label">{name}</span>
                <Button
                  type="text"
                  loading={pending}
                  onClick={signOut}
                  icon={<LogOut size={17} />}
                  aria-label="Đăng xuất"
                />
              </>
            ) : (
              <Link href="/">Đăng nhập</Link>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="main-container">
        {children}
      </main>
    </>
  );
}
