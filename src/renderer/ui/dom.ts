type Child = Node | string | number | null | undefined | false | Child[];
type Handler = (event: Event) => void;

export interface Props {
  class?: string;
  text?: string;
  on?: Partial<Record<keyof HTMLElementEventMap, Handler>>;
  [attr: string]: unknown;
}

function append(parent: Node, children: Child[]): void {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(parent, c);
    else parent.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

function applyProps(el: Element, props: Props): void {
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.setAttribute('class', String(value));
    else if (key === 'text') el.textContent = String(value);
    else if (key === 'on') {
      for (const [type, fn] of Object.entries(value as Record<string, Handler>)) el.addEventListener(type, fn);
    } else el.setAttribute(key, value === true ? '' : String(value));
  }
}

/** Tiny element builder. Never uses innerHTML, so it plays well with the CSP. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  applyProps(el, props);
  append(el, children);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  applyProps(el, props);
  append(el, children);
  return el;
}

/** Decorative emoji, hidden from screen readers. */
export function em(char: string): HTMLSpanElement {
  return h('span', { class: 'em', 'aria-hidden': 'true' }, char);
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}
