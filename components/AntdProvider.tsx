"use client";

import { ConfigProvider } from "antd";
import type { ReactNode } from "react";

const AntdProvider = ({ children }: { children: ReactNode }) => (
  <ConfigProvider
    theme={{
      components: {
        Skeleton: {
          gradientFromColor: "#ede9fe",
          gradientToColor: "#ddd6fe",
          blockRadius: 8,
        },
      },
    }}
  >
    {children}
  </ConfigProvider>
);

export default AntdProvider;
