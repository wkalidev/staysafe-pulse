import { s } from './dom';

/** The Stay Safe Pulse mark: lime {wk} braces around a pulse line, on navy. */
export function brandMark(): SVGSVGElement {
  return s(
    'svg',
    { viewBox: '0 0 512 512', 'aria-hidden': 'true' },
    s('rect', { width: 512, height: 512, rx: 116, fill: '#0C1022' }),
    s('rect', {
      x: 6,
      y: 6,
      width: 500,
      height: 500,
      rx: 110,
      fill: 'none',
      stroke: 'rgba(255,255,255,0.12)',
      'stroke-width': 4,
    }),
    s('path', {
      d: 'M178 116C136 116 126 138 126 176V214C126 240 113 256 86 256C113 256 126 272 126 298V336C126 374 136 396 178 396M334 116C376 116 386 138 386 176V214C386 240 399 256 426 256C399 256 386 272 386 298V336C386 374 376 396 334 396',
      fill: 'none',
      stroke: '#D6F048',
      'stroke-width': 38,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
    s('path', {
      d: 'M172 262H206L228 220L256 318L282 166L306 292L322 262H340',
      fill: 'none',
      stroke: '#FFFFFF',
      'stroke-width': 26,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
  );
}

function icon(d: string): SVGSVGElement {
  return s(
    'svg',
    {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    s('path', { d }),
  );
}

export const icons = {
  gear: () =>
    icon(
      'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    ),
  cameraOff: () =>
    icon('M2 2l20 20M16 16v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m4 0h4a2 2 0 0 1 2 2v3.3l1 1 5-3.3v8'),
  camera: () => icon('M23 7l-7 5 7 5V7zM14 5H3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z'),
  copy: () => icon('M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'),
  phoneOff: () =>
    icon(
      'M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 4.2 2 2 0 0 1 5.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.4 2.1L9 9.7M23 1L1 23',
    ),
  bolt: () => icon('M13 2L3 14h9l-1 8 10-12h-9l1-8z'),
};
