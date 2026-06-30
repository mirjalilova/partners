import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Monochrome black & white palette — PURE neutral grayscale (R=G=B, no tint)
        brand: {
          50: "#f7f7f7",
          100: "#ededed",
          200: "#d9d9d9",
          300: "#b8b8b8",
          400: "#8a8a8a",
          500: "#5e5e5e",
          600: "#444444",
          700: "#2e2e2e",
          800: "#1a1a1a",
          900: "#0a0a0a",
          DEFAULT: "#0f0f0f",
        },
        accent: {
          DEFAULT: "#ededed", // light neutral — highlight on dark surfaces
          soft: "#f4f4f4",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,.04), 0 8px 24px -12px rgba(0,0,0,.12)",
        lift: "0 4px 12px rgba(0,0,0,.08), 0 24px 48px -24px rgba(0,0,0,.25)",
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
