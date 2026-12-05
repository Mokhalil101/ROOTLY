export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    fontFamily: { sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'] },
    colors: { bg: 'var(--bg)', card: 'var(--card)', soft: 'var(--soft)', ink: 'var(--ink)', mute: 'var(--mute)', line: 'var(--line)',
      forest: '#244C3A', botanical: '#477A55', sage: '#A8B99A', lime: '#C5DC75', amber: '#D9A441', coral: '#D97757' } } },
}
