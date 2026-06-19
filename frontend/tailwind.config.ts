import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Professional legal palette — chuqur navy + slate neytrallar
        brand: {
          50: "#eef2f7",
          100: "#dde6f1",
          200: "#bccde3",
          300: "#90aacd",
          400: "#5f80b0",
          500: "#3d5e93",
          600: "#2f4a78",
          700: "#283d62",
          800: "#1e2e49",
          900: "#0f1b2d",
          DEFAULT: "#1e2e49",
        },
        accent: {
          DEFAULT: "#c9a227", // nozik oltin — legal/rasmiy urg'u
          soft: "#f3ecd2",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,27,45,.04), 0 8px 24px -12px rgba(16,27,45,.12)",
        lift: "0 4px 12px rgba(16,27,45,.08), 0 24px 48px -24px rgba(16,27,45,.25)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
    },
  },
  plugins: [],
};
export default config;
