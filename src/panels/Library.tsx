import { useEffect, useState, type ReactNode } from 'react';
import { nodesBox } from '../core/node';
import { r2, toPath } from '../core/path/serialize';
import { az } from '../i18n/az';
import { startDrag } from '../library/drag';
import { removeSaved, saveSelection, useMine, type SavedItem } from '../library/mine';
import { fold } from '../library/search';
import { insertFile, insertIcon, insertSaved } from '../store/files';
import { useEditor } from '../store/state';
import { Button, cx, FileButton, Segmented } from '../ui/controls';
import { Icon } from '../ui/Icon';
import ui from '../ui/ui.module.css';
import css from './Panels.module.css';

interface LibraryIcon {
  id: string;
  name: string;
  category: string;
  line: string | null;
  solid: string;
  solidSize: number;
}
type Category = keyof typeof az.library.categories;
type At = { x: number; y: number };

const t = az.library;

const Tile = ({ name, insert, viewBox, line, children, after }: {
  name: string;
  insert: (at?: At) => void;
  viewBox: string;
  line?: boolean;
  children: ReactNode;
  after?: ReactNode;
}) => (
  <li>
    <button type="button" className={ui.tile} aria-label={t.add(name)} title={name} draggable onDragStart={() => startDrag(insert)} onClick={() => insert()}>
      <svg
        viewBox={viewBox}
        aria-hidden="true"
        {...(line ? { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } : { fill: 'currentColor' })}
      >
        {children}
      </svg>
    </button>
    {after}
  </li>
);

function SavedTile({ item }: { item: SavedItem }) {
  const b = nodesBox(item.nodes)!;
  return (
    <Tile
      name={item.name}
      insert={(at) => insertSaved(item.name, item.nodes, at)}
      viewBox={[b.x, b.y, b.w || 1, b.h || 1].map(r2).join(' ')}
      after={
        <button type="button" className={css.removeSaved} aria-label={t.remove(item.name)} title={t.remove(item.name)} onClick={() => removeSaved(item.id)}>
          <Icon name="close" />
        </button>
      }
    >
      {item.nodes.map((n) =>
        n.kind === 'path' ? (
          <path
            key={n.id}
            d={toPath(n.segs, 2)}
            fill={n.gradient?.from ?? n.fill}
            fillRule={n.fillRule}
            stroke={n.stroke}
            strokeWidth={n.strokeWidth}
          />
        ) : (
          <text key={n.id} x={n.x} y={n.y} fontSize={n.fontSize} fontFamily={n.fontFamily} fontWeight={n.fontWeight} fill={n.fill}>
            {n.text}
          </text>
        ),
      )}
    </Tile>
  );
}

export function Library() {
  const [icons, setIcons] = useState<LibraryIcon[] | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [style, setStyle] = useState<'line' | 'solid'>('line');
  const mine = useMine((s) => s.items);
  const canSave = useEditor((s) => s.selection.length > 0);

  useEffect(() => {
    import('../library/icons.json').then(
      (m) => setIcons(m.default),
      () => setIcons([]),
    );
  }, []);

  const q = fold(query);
  const saved = category === 'mine' || category === 'all' ? mine.filter((m) => fold(m.name).includes(q)) : [];
  const found = (icons ?? []).filter((i) => (category === 'all' || i.category === category) && (fold(i.name).includes(q) || i.id.includes(q)));

  return (
    <>
      <div className={css.search}>
        <div className={css.searchField}>
          <input className={ui.input} type="search" aria-label={t.search} placeholder={t.placeholder} value={query} onChange={(e) => setQuery(e.target.value)} />
          <Icon name="search" />
        </div>
        <Segmented
          label={t.style}
          value={style}
          onChange={setStyle}
          options={[
            { value: 'line', label: t.line },
            { value: 'solid', label: t.solid },
          ]}
        />
        <div className={css.chips}>
          {(Object.keys(t.categories) as Category[]).map((c) => (
            <button key={c} type="button" className={cx(ui.chip, c === category && ui.on)} aria-pressed={c === category} onClick={() => setCategory(c)}>
              {t.categories[c]}
            </button>
          ))}
        </div>
      </div>
      <div className={cx(css.body, css.icons, ui.scroll)}>
        <ul className={css.iconGrid}>
          {saved.map((m) => (
            <SavedTile key={m.id} item={m} />
          ))}
          {found.map((i) => {
            const line = style === 'line' && i.line !== null;
            const d = line ? i.line! : i.solid;
            const size = line ? 24 : i.solidSize;
            return (
              <Tile key={i.id} name={i.name} line={line} viewBox={`0 0 ${size} ${size}`} insert={(at) => insertIcon(i.name, d, size, line, at)}>
                <path d={d} />
              </Tile>
            );
          })}
        </ul>
        {!saved.length && !found.length && (
          <p className={css.empty}>{category === 'mine' && !q ? t.emptyMine : icons ? t.notFound : t.loading}</p>
        )}
      </div>
      <div className={css.footer}>
        <FileButton accept=".svg,image/svg+xml" onFile={(f) => insertFile(f)}>
          <Icon name="plus" />
          {t.addFile}
        </FileButton>
        <Button icon="star" disabled={!canSave} onClick={saveSelection}>
          {t.save}
        </Button>
      </div>
    </>
  );
}
