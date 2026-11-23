/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        hikers: {
          gold: '#F59E0B',
          dark: '#111827',
          charcoal: '#1F2937',
          accent: '#10B981',
          danger: '#EF4444',
        },
      },
    },
  },
  plugins: [],
}
