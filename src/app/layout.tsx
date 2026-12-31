import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { MotionSetting } from "@/components/motion";
import "./globals.css";

export const metadata: Metadata = {
  title: "Welcru",
  description: "현장직 채용을 결원부터 정착까지 잇는 채용 운영 서비스",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body><MotionSetting>{children}</MotionSetting></body>
    </html>
  );
}
