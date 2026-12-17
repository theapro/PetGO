import type { Config } from "tailwindcss";

/**
 * PetGO design system.
 * The legacy `slate`, `teal`, `amber`, `stone` scales are remapped to the PetGO
 * warm palette so every page (and every future page) inherits the same identity.
 */
const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Nunito Sans'", "'Segoe UI Variable Text'", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",

        // Brand scales
        cream: "#FBF9F5",
        mint: { DEFAULT: "#EAF6EF", deep: "#D3ECDF" },
        peach: { DEFAULT: "#F5C9B8", soft: "#FBE8DF" },
        butter: { DEFAULT: "#F7EAC4", soft: "#FBF4DF" },

        // Remapped legacy scales (warm neutrals + brand teal)
        slate: {
          50: "#FAF8F4",
          100: "#F4F2EC",
          200: "#EEECE5",
          300: "#DEDBD1",
          400: "#A9B0AA",
          500: "#828B84",
          600: "#646D67",
          700: "#454C48",
          800: "#343B38",
          900: "#292F2D",
          950: "#1C211F",
        },
        stone: {
          50: "#FAF8F4",
          100: "#F4F2EC",
          200: "#EEECE5",
          300: "#E2DFD5",
          400: "#B5B9AE",
          500: "#828B84",
          600: "#646D67",
          700: "#454C48",
          800: "#343B38",
          900: "#292F2D",
        },
        teal: {
          50: "#EAF6EF",
          100: "#D7EDE2",
          200: "#B4DCC9",
          300: "#86C3AC",
          400: "#4FA28F",
          500: "#2B8C7D",
          600: "#1D8274",
          700: "#187D70",
          800: "#126358",
          900: "#0E4D45",
          950: "#093630",
        },
        amber: {
          50: "#FDF9EC",
          100: "#F7EAC4",
          200: "#F0DB9F",
          300: "#E9C873",
          400: "#E2B54B",
          500: "#D39E32",
          600: "#B38224",
          700: "#8D651B",
          800: "#6E4F18",
          900: "#553D15",
          950: "#3A290D",
        },
      },
      maxWidth: { "7xl": "1240px" },
      borderRadius: {
        DEFAULT: "8px",
        sm: "10px",
        md: "12px",
        lg: "14px",
        xl: "20px",
        "2xl": "24px",
        "3xl": "28px",
      },
      boxShadow: {
        sm: "0 1px 2px rgba(41,47,45,0.04), 0 1px 1px rgba(41,47,45,0.03)",
        DEFAULT: "0 2px 6px rgba(41,47,45,0.05)",
        md: "0 6px 18px -6px rgba(41,47,45,0.10)",
        lg: "0 14px 36px -14px rgba(41,47,45,0.16)",
        soft: "0 1px 2px rgba(41,47,45,0.03), 0 8px 24px -12px rgba(41,47,45,0.10)",
        lift: "0 2px 4px rgba(41,47,45,0.04), 0 18px 40px -16px rgba(24,125,112,0.22)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.97) translateY(-4px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        "slide-up": {
          "0%": { transform: "translateY(24px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        "pop-in": "pop-in 0.16s ease-out both",
        "slide-up": "slide-up 0.28s cubic-bezier(0.22,1,0.36,1) both",
        shimmer: "shimmer 1.4s linear infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
