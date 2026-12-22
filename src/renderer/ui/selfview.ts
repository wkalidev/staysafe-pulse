import type { Thumbnail } from '../../core/preview';
import { em, h, s } from './dom';

export interface SelfView {
  el: HTMLElement;
  draw(thumb: Thumbnail): void;
}

/** Small mirrored self-view built from frames the SDK hands to the main process. */
export function selfView(simulated: boolean): SelfView {
  const canvas = h('canvas', { width: 224, height: 126, 'aria-hidden': 'true' });
  const placeholder = h(
    'div',
    { class: 'placeholder' },
    em(simulated ? '🧪' : '📷'),
    simulated ? 'Simulated camera. No real camera is used.' : 'Camera is on. Your self-view shows up here.',
  );
  const el = h(
    'div',
    { class: 'selfview', role: 'img', 'aria-label': 'Camera self-view' },
    placeholder,
    framingGuide(),
  );
  const ctx = canvas.getContext('2d');
  let mounted = false;
  return {
    el,
    draw(thumb) {
      if (!ctx) return;
      if (!mounted) {
        mounted = true;
        placeholder.remove();
        el.prepend(canvas);
      }
      if (canvas.width !== thumb.width || canvas.height !== thumb.height) {
        canvas.width = thumb.width;
        canvas.height = thumb.height;
        // Match the box to the camera frame so nothing the SDK sees is cropped away.
        el.style.aspectRatio = `${thumb.width} / ${thumb.height}`;
      }
      ctx.putImageData(new ImageData(new Uint8ClampedArray(thumb.data), thumb.width, thumb.height), 0, 0);
    },
  };
}

/**
 * Dashed head-and-shoulders outline. Breathing needs the upper chest in view,
 * so the guide shows where the shoulders and chest should sit, not just a face.
 */
function framingGuide(): SVGSVGElement {
  return s(
    'svg',
    { class: 'frame-guide', viewBox: '0 0 160 120', preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true' },
    // Head
    s('ellipse', { cx: '80', cy: '37', rx: '17', ry: '21' }),
    // Neck, shoulders and upper chest, open at the bottom edge of the frame
    s('path', {
      d: 'M71 57 L70 66 C52 69 36 76 30 92 L26 120 M89 57 L90 66 C108 69 124 76 130 92 L134 120',
    }),
    // Upper-chest zone the SDK watches for breathing
    s('path', { class: 'chest', d: 'M50 92 Q80 84 110 92 L112 116 Q80 110 48 116 Z' }),
  );
}
