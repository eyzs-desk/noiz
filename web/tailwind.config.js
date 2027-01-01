/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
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
          waveGlow: '#52B788',
          pill: '#EFEBE1',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Fredoka', 'Plus Jakarta Sans', 'sans-serif'],
        sans: ['var(--font-sans)', 'Plus Jakarta Sans', 'sans-serif'],
      },
      borderRadius: {
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        clay: '0 10px 26px -6px rgba(10, 10, 10, 0.14), inset 0 2px 0 rgba(255, 255, 255, 0.55)',
        sticker: '0 8px 18px rgba(10, 10, 10, 0.18)',
        nav: '0 14px 36px -8px rgba(10, 10, 10, 0.22), 0 2px 6px rgba(10, 10, 10, 0.06)',
        folder: '0 12px 24px -8px rgba(10, 10, 10, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
      },
    },
  },
  plugins: [],
};
