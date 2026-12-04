'use client';

import { createGlobalStyle } from 'styled-components';

export const GlobalStyle = createGlobalStyle`
  :root {
    --seogram-border: ${({ theme }) => theme.colors.border};
    --seogram-border-light: ${({ theme }) => theme.colors.borderLight};
    --seogram-surface: ${({ theme }) => theme.colors.surface};
    --seogram-surface-hover: ${({ theme }) => theme.colors.surfaceHover};
    --seogram-card: ${({ theme }) => theme.colors.cardBg};
    --seogram-text: ${({ theme }) => theme.colors.text};
    --seogram-secondary: ${({ theme }) => theme.colors.textSecondary};
    --seogram-muted: ${({ theme }) => theme.colors.textMuted};
    --seogram-primary: ${({ theme }) => theme.colors.primary};
    --seogram-accent: rgb(255, 107, 53);
    --seogram-accent-soft: rgba(255, 107, 53, 0.1);
    --seogram-inverse: ${({ theme }) => theme.colors.textInverse};
    --seogram-code-bg: ${({ theme }) => theme.colors.codeBg};
    --seogram-code-text: ${({ theme }) => theme.colors.codeText};
    --seogram-danger: ${({ theme }) => (theme.mode === 'dark' ? '#FCA5A5' : '#B91C1C')};
    --seogram-danger-bg: ${({ theme }) => (theme.mode === 'dark' ? 'rgba(239, 68, 68, 0.12)' : '#FEF2F2')};
    --seogram-warning-bg: ${({ theme }) => theme.colors.warningBg};
    --seogram-warning-text: ${({ theme }) => (theme.mode === 'dark' ? '#FCD34D' : '#92400E')};
    --seogram-warning-border: ${({ theme }) => (theme.mode === 'dark' ? 'rgba(245, 158, 11, 0.32)' : '#FDE68A')};
  }

  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html {
    font-size: 14.5px;
    scroll-behavior: smooth;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: optimizeLegibility;
    height: 100%;
    overflow-x: clip;
    max-width: 100%;
  }

  html[data-theme='dark'] {
    color-scheme: dark;
  }

  html[data-theme='dark'] body {
    background-color: #000000;
    color: #FFFFFF;
  }

  h1, h2, h3, h4, h5, h6 {
    font-family: ${({ theme }) => theme.fonts.sans};
    color: inherit;
    font-weight: 500;
  }

  body {
    min-height: 100%;
    width: 100%;
    max-width: 100%;
    background-color: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.sans};
    line-height: ${({ theme }) => theme.lineHeights.normal};
    overflow-x: clip;
    position: relative;
    display: flex;
    flex-direction: column;
    transition: background-color 0.2s ease, color 0.2s ease;
  }

  /* Prevent text and container overflow on small mobile viewports */
  p, h1, h2, h3, h4, h5, h6, span, a, li {
    overflow-wrap: break-word;
  }

  img, svg, video, canvas, audio, iframe, embed, object {
    max-width: 100%;
    height: auto;
  }

  a {
    color: inherit;
    text-decoration: none;
    transition: opacity 0.2s ease;
  }

  button {
    font-family: inherit;
    border: none;
    background: none;
    cursor: pointer;
    outline: none;
    -webkit-tap-highlight-color: transparent;
  }

  input, textarea, select {
    font-family: inherit;
    font-size: inherit;
    box-sizing: border-box;
    max-width: 100%;
  }

  code, pre, kbd {
    font-family: ${({ theme }) => theme.fonts.mono};
    max-width: 100%;
  }

  ::selection {
    background-color: ${({ theme }) => theme.colors.primary};
    color: ${({ theme }) => theme.colors.textInverse};
  }

  /* Custom subtle scrollbar */
  ::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  ::-webkit-scrollbar-track {
    background: transparent;
  }

  ::-webkit-scrollbar-thumb {
    background: ${({ theme }) => (theme.mode === 'dark' ? '#333333' : '#D9D9D9')};
    border-radius: 9999px;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: ${({ theme }) => (theme.mode === 'dark' ? '#555555' : '#999999')};
  }

  @media print {
    @page {
      margin: 14mm;
    }

    :root {
      --seogram-border: #cccccc;
      --seogram-border-light: #e5e5e5;
      --seogram-surface: #ffffff;
      --seogram-surface-hover: #f5f5f5;
      --seogram-card: #ffffff;
      --seogram-text: #000000;
      --seogram-secondary: #333333;
      --seogram-muted: #555555;
      --seogram-primary: #000000;
      --seogram-inverse: #ffffff;
      --seogram-code-bg: #f5f5f5;
      --seogram-code-text: #000000;
      --seogram-danger: #b91c1c;
      --seogram-danger-bg: #fef2f2;
      --seogram-warning-bg: #fffbeb;
      --seogram-warning-text: #92400e;
      --seogram-warning-border: #fde68a;
    }

    html, body {
      background: #FFFFFF !important;
      color: #000000 !important;
      font-size: 10.5pt;
    }

    [data-seogram-nav] {
      display: none !important;
    }

    header, footer, nav {
      display: none !important;
    }

    main form,
    main button {
      display: none !important;
    }

    main :has(> form) {
      display: none !important;
    }

    main, main * {
      background: transparent !important;
      color: #000000 !important;
      box-shadow: none !important;
      text-shadow: none !important;
      border-color: #d4d4d4 !important;
    }

    main {
      padding: 0 !important;
    }

    main a {
      color: #000000 !important;
      text-decoration: underline;
    }

    main details {
      break-inside: avoid;
    }

    main pre {
      background: #f5f5f5 !important;
      border: 1px solid #d4d4d4 !important;
      max-height: none !important;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
  }
`;
