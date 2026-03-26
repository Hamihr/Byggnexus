import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: "#00685f",
        "primary-container": "#008378",
        "on-primary": "#ffffff",
        surface: "#f6fafe",
        "surface-lowest": "#ffffff",
        "surface-low": "#f0f4f8",
        "surface-container": "#eaeef2",
        "surface-high": "#e4e9ed",
        "surface-highest": "#dfe3e7",
        "surface-variant": "#dfe3e7",
        secondary: "#3f6560",
        "secondary-container": "#c2ebe3",
        "on-secondary-container": "#456b66",
        tertiary: "#924628",
        "tertiary-container": "#b05e3d",
        "on-surface": "#171c1f",
        "on-surface-variant": "#3d4947",
        outline: "#6d7a77",
        "outline-variant": "#bcc9c6",
        error: "#ba1a1a",
        "error-container": "#ffdad6",
      },
      fontFamily: {
        sans: ["Manrope", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "0.75rem",
        "2xl": "1rem",
        full: "9999px",
      },
      boxShadow: {
        card: "0 10px 30px rgba(23, 28, 31, 0.05)",
        "card-hover": "0 16px 40px rgba(23, 28, 31, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
