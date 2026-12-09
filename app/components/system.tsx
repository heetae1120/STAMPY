// Phase 08 shared components. Markup only: every value shown here comes from the caller,
// which must pass real server or demo-store data. Nothing in this file invents numbers.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from '../router';
import { Mascot, type Pose } from '../art/Mascot';
import { StampIcon, StickerIcon } from './ui';

export type Tone = 'ok' | 'info' | 'warn' | 'bad' | 'grape' | 'sticker' | 'neutral';

/** A word with a dot, coloured by a status token set. Colour is never the only signal. */
export function Status({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className="ui-status" data-tone={tone}>{children}</span>;
}

/** Single-line navigation tabs that scroll sideways on narrow screens. */
export function Tabs({ label, items, current }: { label: string; items: { to: string; label: ReactNode; count?: number }[]; current: (to: string) => boolean }) {
  return (
    <nav aria-label={label}>
      <div className="ui-tabs">
        {items.map(item => (
          <Link key={item.to} to={item.to} aria-current={current(item.to) ? 'page' : undefined}>
            {item.label}{item.count != null && <span className="ui-count">{item.count}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Workspace page header: h1, one line of context and actions. */
export function PageHead({ title, children, actions }: { title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="ui-head">
      <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
      {actions && <div className="ui-head-actions">{actions}</div>}
    </header>
  );
}

/** Label + number tile. `kind` paints stamps grape and stickers peach (DESIGN.md). */
export function Stat({ label, value, note, kind, to }: { label: string; value: ReactNode; note?: ReactNode; kind?: 'stamp' | 'sticker'; to?: string }) {
  const icon = kind === 'stamp' ? <StampIcon size={22} /> : kind === 'sticker' ? <StickerIcon size={22} /> : null;
  const body = <>
    <span className="ui-stat-label">{label}</span>
    <span className="ui-stat-value">{icon}{value}</span>
    {note && <span className="ui-stat-note">{note}</span>}
  </>;
  return to
    ? <Link className="ui-stat" to={to} data-kind={kind}>{body}</Link>
    : <div className="ui-stat" data-kind={kind}>{body}</div>;
}
export function Stats({ children, label }: { children: ReactNode; label?: string }) {
  return <div className="ui-stats" role="group" aria-label={label}>{children}</div>;
}

/** Progress bar that always shows its numbers as text too. */
export function Progress({ label, value, max, kind }: { label: string; value: number; max: number; kind?: 'sticker' | 'ok' }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="ui-progress" data-kind={kind}>
      <div className="ui-progress-top"><span>{label}</span><b>{value} / {max}</b></div>
      <div className="ui-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><i style={{ width: ratio * 100 + '%' }} /></div>
    </div>
  );
}

export function Panel({ title, action, children, className = '', id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={'ui-panel ' + className} id={id}>
      {title && (action ? <div className="ui-panel-head"><h2>{title}</h2>{action}</div> : <h2>{title}</h2>)}
      {children}
    </section>
  );
}

/** Placeholder rows while a request is in flight. Announced once as a status. */
export function Skeleton({ rows = 3, block = false, label = '불러오는 중이에요' }: { rows?: number; block?: boolean; label?: string }) {
  return (
    <div className={'ui-skeleton' + (block ? ' is-block' : '')} role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => <span key={i} className="skel" aria-hidden="true" />)}
    </div>
  );
}

/** Empty, error and no-permission states share one layout. Errors never fall back to demo data. */
export function StateView({ kind = 'empty', title, children, actions, pose, compact = false, level = 2 }: {
  kind?: 'empty' | 'error' | 'denied'; title: ReactNode; children?: ReactNode; actions?: ReactNode; pose?: Pose; compact?: boolean; level?: 2 | 3;
}) {
  const H = (`h${level}`) as 'h2';
  const p: Pose = pose ?? (kind === 'error' ? 'discover' : kind === 'denied' ? 'idle' : 'sleep');
  return (
    <div className={'ui-state' + (compact ? ' is-compact' : '')} data-tone={kind === 'error' ? 'bad' : undefined} role={kind === 'error' ? 'alert' : undefined}>
      <Mascot pose={p} size={compact ? 56 : 84} />
      <H>{title}</H>
      {children && <p>{children}</p>}
      {actions && <div className="ui-state-actions">{actions}</div>}
    </div>
  );
}

/** Horizontal scroll box for wide tables. Only when it actually overflows does it become a
 *  focusable, named region, so keyboard users can scroll it (WCAG 2.1.1) without extra tab stops. */
export function ScrollArea({ className, label, children }: { className: string; label?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const [name, setName] = useState(label);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!label) setName(el.querySelector('caption')?.textContent?.trim() || '표');
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [label]);
  return <div ref={ref} className={className} {...(scrolls ? { tabIndex: 0, role: 'region', 'aria-label': name + ' (가로로 스크롤)' } : {})}>{children}</div>;
}
