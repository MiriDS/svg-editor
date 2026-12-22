import { useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { isHex } from '../core/svg/color';
import { az } from '../i18n/az';
import { Icon, type IconName } from './Icon';
import ui from './ui.module.css';

export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  /** Alət göstərişində qısayol. */
  hint?: string;
  size?: number;
}

/** Yalnız ikonlu düymə: adı həm `aria-label`, həm də alət göstərişidir. */
export const IconButton = ({ icon, label, hint, size, className = ui.icon, ...rest }: IconButtonProps) => (
  <button type="button" className={className} aria-label={label} title={hint ? `${label}  ${hint}` : label} {...rest}>
    <Icon name={icon} size={size} />
  </button>
);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  primary?: boolean;
}

export const Button = ({ icon, primary, className, children, ...rest }: ButtonProps) => (
  <button type="button" className={cx(ui.button, primary && ui.primary, className)} {...rest}>
    {icon && <Icon name={icon} />}
    {children}
  </button>
);

export const FileButton = ({ accept, onFile, children, className }: { accept: string; onFile: (f: File) => void; children: ReactNode; className?: string }) => (
  <label className={className ?? ui.button}>
    {children}
    <input
      className="hidden"
      type="file"
      accept={accept}
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) onFile(file);
      }}
    />
  </label>
);

export const OPEN_TYPES = '.svg,.json,.lottie,image/svg+xml,application/json';

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className={ui.segmented} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Enter sahədən çıxır: klaviatura qısayolları yenidən işləyir. */
const leaveOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') e.currentTarget.blur();
};

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  /** Sahənin içindəki qısa işarə; olmasa, etiket sahənin üstündə görünür. */
  mark?: string;
  min?: number;
  max?: number;
  step?: number;
  width?: number;
  bare?: boolean;
  readOnly?: boolean;
}

/** Yazılan mətn fokus itənə qədər olduğu kimi qalır: «12.» və ya boş sahə qiyməti pozmur. */
export function NumberField({ label, value, onChange, mark, min, max, step = 1, width, bare, readOnly }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const input = (
    <input
      className={ui.input}
      type="number"
      aria-label={label}
      title={label}
      style={{ width }}
      min={min}
      max={max}
      step={step}
      readOnly={readOnly}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = e.target.valueAsNumber;
        if (Number.isFinite(v) && v >= (min ?? -Infinity) && v <= (max ?? Infinity)) onChange(v);
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={leaveOnEnter}
    />
  );
  if (bare) return input;
  return (
    <label className={mark ? ui.field : ui.stacked}>
      {mark ? <span aria-hidden="true">{mark}</span> : label}
      {input}
    </label>
  );
}

export const ColorInput = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <input className={ui.color} type="color" aria-label={label} title={label} value={value} onChange={(e) => onChange(e.target.value)} />
);

export function ColorField({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children?: ReactNode }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={ui.row}>
      <ColorInput label={label} value={value} onChange={onChange} />
      <input
        className={cx(ui.input, 'num')}
        aria-label={az.props.hex(label)}
        spellCheck={false}
        value={draft ?? value.toUpperCase()}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = '#' + e.target.value.trim().replace(/^#/, '').toLowerCase();
          if (isHex(v)) onChange(v);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={leaveOnEnter}
      />
      {children}
    </div>
  );
}

/** Palitra: hər rəng öz yerində dəyişdirilir. */
export const Palette = ({ colors, onReplace }: { colors: string[]; onReplace: (from: string, to: string, key: string) => void }) => (
  <div className={ui.swatches} style={{ gap: 8 }}>
    {colors.map((c, i) => (
      <label key={i} className={cx(ui.swatch, ui.big)} title={c} style={{ background: c }}>
        <span className="hidden">{az.props.replaceColor(c)}</span>
        <input type="color" value={c} onChange={(e) => onReplace(c, e.target.value, `palette${i}`)} />
      </label>
    ))}
  </div>
);

interface RangeProps {
  label: string;
  value: number;
  text: string;
  min: number;
  max: number;
  step?: number;
  /** Etiketin eni. */
  labelWidth?: number | string;
  strong?: boolean;
  onChange: (v: number) => void;
}

export const Range = ({ label, value, text, min, max, step = 1, labelWidth = 'auto', strong, onChange }: RangeProps) => (
  <label
    className={ui.range}
    style={{ gridTemplateColumns: `${typeof labelWidth === 'number' ? `${labelWidth}px` : labelWidth} minmax(0, 1fr) 42px` }}
  >
    <span style={{ fontWeight: strong ? 600 : undefined }}>{label}</span>
    <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => onChange(e.target.valueAsNumber)} />
    <output>{text}</output>
  </label>
);

export const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className={ui.check}>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

export function Select<T extends string>({ label, value, options, onChange, visible, width }: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (v: T) => void;
  visible?: boolean;
  width?: number;
}) {
  const select = (
    <select className={ui.input} style={{ width }} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {!(value in options) && <option value={value}>{value}</option>}
      {(Object.keys(options) as T[]).map((k) => (
        <option key={k} value={k}>
          {options[k]}
        </option>
      ))}
    </select>
  );
  return visible ? (
    <label className={ui.stacked}>
      {label}
      {select}
    </label>
  ) : (
    select
  );
}
