// jsdom-da canvas yoxdur: rəng adlarını və mətn enini əvəzləyən kiçik nümunə.
const NAMED: Record<string, string> = { red: '#ff0000', green: '#008000', black: '#000000', white: '#ffffff', blue: '#0000ff' };

HTMLCanvasElement.prototype.getContext = function getContext() {
  let fill = '#000000';
  const noop = () => ({ data: [0, 0, 0, 0] });
  // paper canvas imkanlarını yoxlayır: naməlum metodlar heç nə etmir.
  return new Proxy({
    font: '',
    measureText: (t: string) => ({ width: t.length * 60 }),
    get fillStyle() {
      return fill;
    },
    set fillStyle(v: string) {
      if (/^#[0-9a-f]{6}$/i.test(v)) fill = v.toLowerCase();
      else if (NAMED[v]) fill = NAMED[v];
    },
  }, { get: (o, k) => (k in o ? o[k as never] : noop) });
} as never;
