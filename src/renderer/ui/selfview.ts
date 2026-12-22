import type { Thumbnail } from '../../core/preview';
import { em, h } from './dom';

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
    h('div', { class: 'face-guide', 'aria-hidden': 'true' }),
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
      }
      ctx.putImageData(new ImageData(new Uint8ClampedArray(thumb.data), thumb.width, thumb.height), 0, 0);
    },
  };
}
