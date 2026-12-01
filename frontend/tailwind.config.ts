import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        clinical: {
          white: "#FFFFFF",
          alabaster: "#F8FAFC",
          border: "#E2E8F0",
          teal: "#0D9488",
          "teal-dark": "#0F766E",
          blue: "#0284C7",
          mint: "#10B981",
          crimson: "#DC2626",
          slate: "#0F172A",
          muted: "#334155",
        },
      },
      fontFamily: {
        sans: ["'Segoe UI'", "system-ui", "-apple-system", "BlinkMacSystemFont", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
