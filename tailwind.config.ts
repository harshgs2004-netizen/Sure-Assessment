import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "var(--ink-950)", 800: "var(--ink-800)", 600: "var(--ink-600)", 500: "var(--ink-500)" },
        surface: { DEFAULT: "var(--surface)", soft: "var(--surface-soft)", warm: "var(--surface-warm)" },
        brand: { DEFAULT: "var(--brand-blue)", dark: "var(--brand-blue-dark)", soft: "var(--brand-blue-soft)" },
        positive: { DEFAULT: "var(--positive)", soft: "var(--positive-soft)" },
        attention: { DEFAULT: "var(--attention)", soft: "var(--attention-soft)" },
        danger: { DEFAULT: "var(--danger)", soft: "var(--danger-soft)" },
        line: "var(--line)",
        control: "var(--control-border)",
      },
      borderRadius: { card: "12px", control: "8px" },
      fontFamily: { sans: ["var(--font-sans)"] },
    },
  },
  plugins: [],
};

export default config;
