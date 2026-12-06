import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "숨터",
  description: "지역의 기후안전 공백을 찾고, 쉼터의 실제 운영 상태를 관리하는 플랫폼",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
