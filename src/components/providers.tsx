"use client";

import { App, ConfigProvider, type ThemeConfig } from "antd";
import viVN from "antd/locale/vi_VN";
import type { ReactNode } from "react";

const theme: ThemeConfig = {
  token: {
    colorPrimary: "#000066",
    colorLink: "#1d53e6",
    colorText: "#171735",
    colorTextSecondary: "#54556d",
    colorBorder: "#d9dce7",
    borderRadius: 8,
    fontFamily: 'Manrope, "Segoe UI", sans-serif',
    controlHeight: 40,
  },
  components: {
    Button: { fontWeight: 750, primaryShadow: "none" },
    Table: { headerBg: "#f6f7fc" },
  },
};

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider locale={viVN} theme={theme}>
      <App>{children}</App>
    </ConfigProvider>
  );
}
