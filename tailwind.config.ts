import type { Config } from "tailwindcss";
import animatePlugin from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./modules/**/*.{ts,tsx}",
    "./providers/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    container: {
      center: true,
      padding: "1.25rem",
      screens: {
        "2xl": "1280px"
      }
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        highlight: "hsl(var(--highlight))",
        income: "hsl(var(--income))",
        expense: "hsl(var(--expense))",
        info: "hsl(var(--info) / <alpha-value>)",
        // ADR-0006: status, tint and mark take an opacity modifier (bg-good/10)
        good: "hsl(var(--good) / <alpha-value>)",
        warn: "hsl(var(--warn) / <alpha-value>)",
        bad: "hsl(var(--bad) / <alpha-value>)",
        mark: "hsl(var(--mark) / <alpha-value>)",
        wash: "hsl(var(--wash) / <alpha-value>)"
      },
      // Text uses a readable variant of each colour (lib/themes/css.ts `readableText`): fills
      // and borders keep the brand colour, labels on its tint still pass contrast. Without a
      // skin (the pre-refresh palette) the variables fall back to the colour itself.
      textColor: {
        primary: { DEFAULT: "hsl(var(--primary-text, var(--primary)))" },
        good: "hsl(var(--good-text, var(--good)) / <alpha-value>)",
        warn: "hsl(var(--warn-text, var(--warn)) / <alpha-value>)",
        bad: "hsl(var(--bad-text, var(--bad)) / <alpha-value>)",
        info: "hsl(var(--info-text, var(--info)) / <alpha-value>)",
        income: "hsl(var(--good-text, var(--income)))",
        expense: "hsl(var(--bad-text, var(--expense)))",
        destructive: { DEFAULT: "hsl(var(--bad-text, var(--destructive)))" },
      },
      boxShadow: {
        soft: "var(--shadow-card, 0 2px 8px rgba(15, 23, 42, 0.06))",
        float: "var(--shadow-card, 0 10px 30px rgba(15, 23, 42, 0.08))"
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))"
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.22, 1, 0.36, 1)"
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem"
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        "line-reveal": {
          "0%": { strokeDashoffset: "320" },
          "100%": { strokeDashoffset: "0" }
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.75" },
          "50%": { opacity: "1" }
        },
        "loading-bar": {
          "0%": { transform: "translateX(-100%)" },
          "50%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(100%)" }
        }
      },
      // ADR-0006 skins set --r-*; without a skin the ADR-0005 scale applies.
      borderRadius: {
        lg: "var(--r-lg, var(--radius))",
        md: "var(--r-md, calc(var(--radius) - 2px))",
        sm: "var(--r-sm, calc(var(--radius) - 4px))",
        xl: "var(--r-xl, calc(var(--radius) + 4px))",
        "2xl": "var(--r-2xl, calc(var(--radius) + 8px))",
        "3xl": "var(--r-3xl, 1.5rem)",
        control: "var(--radius-control, calc(var(--radius) - 2px))",
        card: "var(--radius-card, calc(var(--radius) + 4px))"
      },
      animation: {
        "fade-in-up": "fade-in-up 420ms ease-out",
        "line-reveal": "line-reveal 900ms ease-out forwards",
        "pulse-soft": "pulse-soft 1.8s ease-in-out infinite",
        "loading-bar": "loading-bar 1.4s ease-in-out infinite"
      }
    }
  },
  plugins: [animatePlugin]
};

export default config;
