import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "df-blue": "#1A73E8",
        "df-blue-light": "#E8F0FE",
        "df-yellow": "#F9AB00",
        "df-yellow-dark": "#D59200",
        "df-yellow-light": "#FEF7E0",
        "df-green": "#0F9D58",
        "df-green-light": "#E6F4EA",
        "df-red": "#EA4335",
        "df-red-light": "#FCE8E6",
        "df-dark": "#121316",
        "df-border": "#121316",
        "df-card": "#FFFFFF",
        "df-bg": "#FAF9F5",
        "df-gray": "#5F6368",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "sans-serif"],
        sans: ["var(--font-plus-jakarta-sans)", "sans-serif"],
        mono: ["var(--font-fira-code)", "monospace"],
      },
      boxShadow: {
        brutal: "4px 4px 0px #121316",
        "brutal-sm": "2.5px 2.5px 0px #121316",
        "brutal-xs": "2px 2px 0px #121316",
        "brutal-lg": "6px 6px 0px #121316",
      },
    },
  },
  plugins: [],
};

export default config;
