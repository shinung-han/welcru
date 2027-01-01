import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { MotionSetting } from "@/components/motion";
import "./globals.css";

const description = "현장 인력의 채용과 배치를 한곳에서 관리합니다. 가입 없이 바로 체험할 수 있습니다.";

export const metadata: Metadata = {
  metadataBase: new URL("https://welcru.vercel.app"),
  title: "Welcru",
  description,
  /* 링크를 보낼 때 나오는 미리보기. 이미지는 opengraph-image.png, 원본은 docs/images/og.html */
  openGraph: { title: "Welcru", description, siteName: "Welcru", locale: "ko_KR", type: "website" },
  twitter: { card: "summary_large_image" },
  robots: { index: false, follow: false },
};

/** 아이폰 아래쪽 막대까지 바탕을 채우고, 메뉴는 그 위에 둔다. */
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body><MotionSetting>{children}</MotionSetting></body>
    </html>
  );
}
