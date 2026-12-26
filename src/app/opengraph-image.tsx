import { ImageResponse } from "next/og";

export const alt = "EnCare — UK Domiciliary Care, Rota, eMAR & CQC Software";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #F4F7F6 0%, #DCF6E8 45%, #ECE6FE 100%)",
          fontFamily: "sans-serif",
          color: "#0F172A",
        }}
      >
        {/* Top Brand Row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg
              width="64"
              height="64"
              viewBox="0 0 100 100"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect width="100" height="100" rx="26" fill="#237E78" />
              <path
                d="M23 55.5V42.5Q23 39.64 25.22 37.84L46.22 20.84Q47.88 19.5 50 19.5Q52.12 19.5 53.78 20.84L74.78 37.84Q77 39.64 77 42.5V55.5Q77 56.69 76.54 57.8Q76.09 58.9 75.24 59.74Q74.4 60.59 73.3 61.04Q72.19 61.5 71 61.5H35V62.5Q35 66.01 36.24 67.26Q37.49 68.5 41 68.5H71Q72.19 68.5 73.3 68.96Q74.4 69.41 75.24 70.26Q76.09 71.1 76.54 72.2Q77 73.31 77 74.5Q77 75.69 76.54 76.8Q76.09 77.9 75.24 78.74Q74.4 79.59 73.3 80.04Q72.19 80.5 71 80.5H41Q32.51 80.5 27.76 75.74Q23 70.99 23 62.5V55.5ZM35 49.5H65V45.36L50 33.22L35 45.36V49.5Z"
                fill="#FFFFFF"
              />
            </svg>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.5 }}>EnCare</span>
              <span style={{ fontSize: 16, color: "#334155", fontWeight: 600 }}>
                Care, connected.
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: 999,
              background: "#FFFFFF",
              color: "#146C43",
              fontSize: 18,
              fontWeight: 700,
              border: "1px solid #A7F3D0",
            }}
          >
            UK Domiciliary Care Platform
          </div>
        </div>

        {/* Center Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 960 }}>
          <div
            style={{
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: -1.5,
              color: "#0F172A",
            }}
          >
            Smart Staff Rostering, Digital eMAR &amp; CQC Compliance
          </div>
          <div style={{ fontSize: 25, lineHeight: 1.4, color: "#475569", fontWeight: 500 }}>
            Plan visits with drag-and-drop swimlanes &amp; weekly matrix, verify care in real time
            with GPS ECM, and export inspection-ready packs in one click.
          </div>
        </div>

        {/* Bottom Feature Pills */}
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {[
            { label: "Smart Rota & Matrix", bg: "#3D6B68", fg: "#FFFFFF" },
            { label: "Digital eMAR", bg: "#F18D68", fg: "#0F172A" },
            { label: "Live GPS ECM", bg: "#F8C572", fg: "#0F172A" },
            { label: "CQC & Payroll Exports", bg: "#7E84B8", fg: "#FFFFFF" },
          ].map((pill) => (
            <div
              key={pill.label}
              style={{
                display: "flex",
                padding: "12px 22px",
                borderRadius: 16,
                background: pill.bg,
                color: pill.fg,
                fontSize: 19,
                fontWeight: 700,
              }}
            >
              {pill.label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
