/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        noiz: {
          black: '#0A0A0A',
          cream: '#FEFAE0',
          paper: '#FAF8F2',
          pink: '#FF6B9D',
          pinkBubble: '#FF5E78',
          yellow: '#FFE66D',
          orange: '#FF8C42',
          blue: '#4D96FF',
          green: '#6BCB77',
          purple: '#C5B3E6',
          wave: '#2D6A4F',
        },
      },
    },
  },
  plugins: [],
};
