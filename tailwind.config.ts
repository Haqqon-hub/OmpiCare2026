import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#047857",
          hover: "#065F46",
          accent: "#10B981",
          soft: "#ECFDF5",
        },
        cta: {
          DEFAULT: "#F59E0B",
          hover: "#D97706",
        },
        danger: {
          DEFAULT: "#B91C1C",
          accent: "#EF4444",
          soft: "#FEF2F2",
        },
        warning: {
          DEFAULT: "#C2410C",
          accent: "#F97316",
          soft: "#FFF7ED",
        },
        signal: {
          DEFAULT: "#64748B",
          text: "#334155",
          soft: "#F1F5F9",
        },
        canvas: "#F8FAFC",
        surface: "#FFFFFF",
        line: "#E2E8F0",
        ink: {
          DEFAULT: "#0F172A",
          muted: "#475569",
        },
      },
      fontFamily: {
        display: ["var(--font-jakarta)", "sans-serif"],
        heading: ["var(--font-jakarta)", "var(--font-inter)", "sans-serif"],
        sans: ["var(--font-inter)", "sans-serif"],
      },
      fontSize: {
        h1: ["2.25rem", { lineHeight: "1.15" }],
        "h1-lg": ["3rem", { lineHeight: "1.1" }],
        h2: ["1.5rem", { lineHeight: "1.3" }],
        h3: ["1.125rem", { lineHeight: "1.4" }],
        stat: ["2rem", { lineHeight: "1.1" }],
        body: ["0.9375rem", { lineHeight: "1.6" }],
        label: ["0.875rem", { lineHeight: "1.4" }],
        caption: ["0.75rem", { lineHeight: "1.4" }],
      },
      maxWidth: {
        page: "1200px",
      },
      boxShadow: {
        card: "0 4px 20px -2px rgba(15, 23, 42, 0.04)",
        modal: "0 20px 40px -8px rgba(15, 23, 42, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
