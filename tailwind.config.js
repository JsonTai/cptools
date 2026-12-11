/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: {
        lottery: {
          red: '#e53935',
          redDark: '#b71c1c',
          blue: '#1e63d3',
          blueDark: '#0d47a1',
          gold: '#f5a623',
          ink: '#1f2430',
        },
      },
      boxShadow: {
        ball: '0 2px 5px rgba(0,0,0,0.18), inset 0 -3px 6px rgba(0,0,0,0.18), inset 0 3px 6px rgba(255,255,255,0.5)',
        card: '0 4px 16px rgba(0,0,0,0.08)',
      },
      fontFamily: {
        num: ['DIN Alternate', 'Arial Rounded MT Bold', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
