import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "FundamentalIQ AI. Understand the Business Behind the Numbers.";

export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#0B1114", color: "#F2F5F1" }}>
      <svg width="150" height="150" viewBox="0 0 32 32">
        <path d="M3 27 L13 23 L29 27 L19 31 Z" fill="#18A77A" opacity="0.35" /><path d="M3 21 L13 17 L29 21 L19 25 Z" fill="#18A77A" opacity="0.6" />
        <path d="M3 15 L13 11 L29 15 L19 19 Z" fill="#18A77A" /><path d="M9 12.2 V8 L13 6.4 V10.6 Z M15 10.8 V4.6 L19 3 V11.8 Z M21 12.6 V1.6 L25 0 V13.6 Z" fill="#F2F5F1" />
      </svg>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 76, letterSpacing: -2 }}>FundamentalIQ AI</div>
        <div style={{ fontSize: 36, color: "#A6B4AE", marginTop: 12 }}>Understand the Business Behind the Numbers.</div>
      </div>
    </div>,
    size,
  );
}
