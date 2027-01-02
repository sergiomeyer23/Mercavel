import plugin from 'tailwindcss/plugin.js'

/** @type {import('tailwindcss').Config} */
const config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // verde do logo, com o mesmo ritmo de contraste da escala do tailwind
        marca: {
          50: '#f7fdfa',
          100: '#e4fbef',
          200: '#c5f4db',
          300: '#93e9ba',
          400: '#5ad592',
          500: '#2fbf71',
          600: '#219f5b',
          700: '#1e7e4a',
          800: '#1d653e',
          900: '#1a5435',
        },
        // azul-marinho usado no nome do logo
        tinta: {
          900: '#0b1b2a',
        },
        // tokens exatos do layout aprovado da Mavi (despacho de 01/01/2027)
        mavi: {
          primario: '#26C16D',
          escuro: '#137A43',
          claro: '#E3F5EA',
          suave: '#EAF7EF',
          texto: '#061A2A',
          apoio: '#5B6B73',
          borda: '#DFE9E1',
          fundo: '#F2FAF4',
        },
        // Bombavel: verde da Petrobras (#009444), com o amarelo (#FFCC00) e o azul (#0057B8) do Ipiranga
        bomba: {
          50: '#eafaf1',
          100: '#d3f2de',
          200: '#a8e5c2',
          300: '#6fd298',
          400: '#35bd6d',
          500: '#009444',
          600: '#007a38',
          700: '#00612d',
          800: '#004e25',
          900: '#003f1e',
          amarelo: '#ffcc00',
          azul: '#0057b8',
        },
        // Farmavel: tons de vermelho
        farma: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
      },
      boxShadow: {
        mavi: '0 8px 24px rgba(6, 26, 42, 0.16)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [
    // Lista do celular em tela baixa (360×740): o que cerca as linhas encolhe para caberem 10 itens.
    // 780px fica entre os dois tamanhos de referência, 740 e 844, e deixa o 390×844 como está.
    plugin(({ addVariant }) => addVariant('tela-baixa', '@media (max-height: 780px)')),
  ],
}

export default config
