/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './app.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      },
      colors: {
        gimex: {
          orange: '#F27405',
          orangeGlow: '#FF8C24',
          orangeAA: '#B85400', // naranja con contraste AA sobre fondo claro
          slate: '#222F38',
          obsidian: '#0B1014',
        },
      },
      keyframes: {
        fadeIn: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { fadeIn: 'fadeIn 0.2s ease-out' },
    },
  },
};
