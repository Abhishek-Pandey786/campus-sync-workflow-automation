/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Heebo', 'system-ui', '-apple-system', 'sans-serif'],
        body: ['Heebo', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: {
        navy: { 700: '#243A5E', 900: '#14213D', 950: '#0D1628' },
        gold: { 400: '#E8A93A', 700: '#8A5608' }, // never gold-400 text on light backgrounds
        cream: '#FAF6EE',
        paper: '#FFFFFF',
        ink: '#1C1F26',
        muted: '#575D6B',
        line: '#E4DCCB',
        control: '#877F6E',
        ok: '#1E6B43',
        warn: '#8A5300',
        bad: '#A4271F',
      },
      // Dialog entrances only
      animation: {
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.25s ease-out',
      },
      keyframes: {
        slideUp: {
          '0%':   { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%':   { opacity: '0', transform: 'translateX(100%)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
    }
  },
  plugins: [
    require('@tailwindcss/forms')
  ]
}
