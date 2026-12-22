import { isPixelFree, type Thumbnail } from '../../core/preview';
import { em, h, s } from './dom';

export interface SelfView {
  el: HTMLElement;
  draw(thumb: Thumbnail): void;
}

export interface SelfViewOptions {
  simulated: boolean;
  /** "Hide my camera image": read on every frame, so the setting applies at once. */
  hidden(): boolean;
}

/**
 * Small mirrored self-view built from frames the SDK hands to the main process.
 * With "Hide my camera image" on (the default), the main process sends only the
 * frame size, and this shows the outline on a dark background with a small
 * "camera on" light. The real image is never drawn.
 */
export function selfView(o: SelfViewOptions): SelfView {
  const canvas = h('canvas', { width: 224, height: 126, 'aria-hidden': 'true' });
  const placeholder = h(
    'div',
    { class: 'placeholder' },
    em(o.simulated ? '🧪' : '📷'),
    o.simulated ? 'Simulated camera. No real camera is used.' : 'Camera is on. Your self-view shows up here.',
  );
  const indicator = h(
    'div',
    { class: 'privacy-tag', hidden: true },
    h('span', { class: 'rec', 'aria-hidden': 'true' }),
    'Camera on · image hidden',
  );
  const el = h(
    'div',
    { class: 'selfview', role: 'img', 'aria-label': 'Camera self-view' },
    placeholder,
    framingGuide(),
    indicator,
  );
  const ctx = canvas.getContext('2d');
  let mode: 'none' | 'image' | 'private' = 'none';

  const setMode = (next: 'image' | 'private') => {
    if (next === mode) return;
    mode = next;
    placeholder.remove();
    el.classList.toggle('private', next === 'private');
    el.setAttribute('aria-label', next === 'private' ? 'Camera on, image hidden' : 'Camera self-view');
    indicator.hidden = next !== 'private';
    if (next === 'image') el.prepend(canvas);
    else {
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      canvas.remove();
    }
  };

  return {
    el,
    draw(thumb) {
      if (canvas.width !== thumb.width || canvas.height !== thumb.height) {
        canvas.width = thumb.width;
        canvas.height = thumb.height;
        // Match the box to the camera frame so nothing the SDK sees is cropped away.
        el.style.aspectRatio = `${thumb.width} / ${thumb.height}`;
      }
      if (o.hidden() || isPixelFree(thumb) || !ctx) {
        setMode('private');
        return;
      }
      setMode('image');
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
