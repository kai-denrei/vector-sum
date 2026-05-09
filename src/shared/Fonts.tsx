// Shared font + global style block. Mounted once at the App root.
// Lifted from the original simulator's FontImports component and broadened
// to cover the philosophy tab's prose treatment.

import { C } from './theme';

export function Fonts() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;1,9..144,300;1,9..144,400&family=IBM+Plex+Mono:wght@300;400;500&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');

      *, *::before, *::after { box-sizing: border-box; }
      html, body { margin: 0; background: ${C.bg}; }
      body {
        color: ${C.text};
        font-family: ${'"IBM Plex Sans", -apple-system, system-ui, sans-serif'};
        -webkit-text-size-adjust: 100%;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      ::selection { background: ${C.amberDim}; color: ${C.bg}; }

      /* Slider styling — dark, square thumb. Touch-friendly on coarse pointers. */
      input[type="range"].vcs-slider {
        -webkit-appearance: none;
        appearance: none;
        height: 18px;
        background: transparent;
        cursor: pointer;
        width: 100%;
      }
      input[type="range"].vcs-slider::-webkit-slider-runnable-track {
        height: 2px;
        background: ${C.border};
      }
      input[type="range"].vcs-slider::-moz-range-track {
        height: 2px;
        background: ${C.border};
      }
      input[type="range"].vcs-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 12px;
        height: 12px;
        background: ${C.amber};
        margin-top: -5px;
        border: none;
        border-radius: 0;
        transition: background 120ms;
      }
      input[type="range"].vcs-slider::-webkit-slider-thumb:hover {
        background: ${C.amberBright};
      }
      input[type="range"].vcs-slider::-moz-range-thumb {
        width: 12px;
        height: 12px;
        background: ${C.amber};
        border: none;
        border-radius: 0;
      }

      @media (pointer: coarse) {
        input[type="range"].vcs-slider {
          height: 28px;
        }
        input[type="range"].vcs-slider::-webkit-slider-thumb {
          width: 22px;
          height: 22px;
          margin-top: -10px;
        }
        input[type="range"].vcs-slider::-moz-range-thumb {
          width: 22px;
          height: 22px;
        }
        .vcs-tap { min-height: 44px; }
      }

      /* Hover for buttons not on amber bg */
      button.vcs-btn:hover { color: ${C.amber}; }
      button.vcs-btn-active:hover { color: ${C.bg} !important; }

      /* Markdown prose layer — used by the Philosophy tab */
      .prose {
        font-family: ${'"Fraunces", Georgia, serif'};
        font-size: 17.5px;
        line-height: 1.65;
        color: ${C.text};
        max-width: clamp(16ch, 92vw, 68ch);
        margin: 0 auto;
        padding: 32px 20px 80px;
      }
      @media (min-width: 720px) {
        .prose { font-size: 18.5px; padding: 56px 24px 120px; }
      }
      .prose p { margin: 1.05em 0; }
      .prose a {
        color: ${C.amber};
        text-decoration: underline;
        text-decoration-color: ${C.amberDim};
        text-underline-offset: 3px;
        transition: color 120ms, text-decoration-color 120ms;
      }
      .prose a:hover {
        color: ${C.amberBright};
        text-decoration-color: ${C.amberBright};
      }
      .prose strong {
        font-family: ${'"IBM Plex Sans", -apple-system, system-ui, sans-serif'};
        font-weight: 500;
        color: ${C.text};
        letter-spacing: -0.005em;
      }
      .prose em { font-style: italic; }
      .prose blockquote {
        font-style: italic;
        color: ${C.text};
        border-left: 3px solid ${C.amber};
        margin: 1.5em 0;
        padding: 0.2em 0 0.2em 1.1em;
        background: ${C.panel};
      }
      .prose blockquote p { margin: 0.4em 0; }
      .prose ul, .prose ol {
        padding-left: 1.4em;
        margin: 1em 0;
      }
      .prose li { margin: 0.45em 0; }
      .prose ul li::marker { color: ${C.amberDim}; }
      .prose ol li::marker { color: ${C.amberDim}; font-family: ${'"IBM Plex Mono", monospace'}; font-size: 0.85em; }
      .prose hr {
        border: 0;
        height: 1px;
        background: linear-gradient(to right, ${C.border}, ${C.border} 40%, transparent);
        margin: 2.4em 0;
      }
      .prose code {
        font-family: ${'"IBM Plex Mono", monospace'};
        font-size: 0.86em;
        color: ${C.teal};
        background: ${C.panel};
        padding: 0.1em 0.35em;
        border: 1px solid ${C.borderSoft};
      }
      .prose pre {
        background: ${C.panel};
        border: 1px solid ${C.border};
        padding: 14px 16px;
        overflow-x: auto;
        font-size: 0.86em;
      }
      .prose pre code { background: none; border: none; padding: 0; color: ${C.text}; }

      .prose h2.section {
        font-family: ${'"Fraunces", Georgia, serif'};
        font-weight: 300;
        font-size: clamp(26px, 4vw, 34px);
        letter-spacing: -0.01em;
        color: ${C.text};
        margin: 2.2em 0 0.6em;
        line-height: 1.2;
      }
      .prose h2.section .eyebrow {
        display: block;
        font-family: ${'"IBM Plex Mono", monospace'};
        font-size: 10.5px;
        letter-spacing: 0.22em;
        color: ${C.textFaint};
        margin-bottom: 10px;
        font-weight: 400;
      }
      .prose h3 {
        font-family: ${'"IBM Plex Sans", sans-serif'};
        font-weight: 500;
        font-size: 1.05em;
        color: ${C.amber};
        letter-spacing: -0.005em;
        margin: 1.8em 0 0.4em;
      }

      /* Reduced motion respect — hint, also enforced in JS */
      @media (prefers-reduced-motion: reduce) {
        * { transition: none !important; }
      }
    `}</style>
  );
}
