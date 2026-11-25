import { useEffect } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { Icon } from './Icon';

type PanelProps<T extends string> = {
  title: string;
  tabs: readonly T[];
  labels: Record<T, string>;
  tab: T;
  onTab: (tab: T) => void;
  /** Set when shown over the game. Without it the panel is the whole page. */
  onClose?: (() => void) | undefined;
  children: ReactNode;
};

/** Full page with tabs, used for the leaderboard and help. */
export const Panel = <T extends string>({ title, tabs, labels, tab, onTab, onClose, children }: PanelProps<T>) => {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const onTabKey = (e: ReactKeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    if (step === 0 || !next) return;
    onTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <section className="screen scrolls sheet-page" role={onClose ? 'dialog' : undefined} aria-modal={onClose ? true : undefined} aria-label={title}>
      <header className="top">
        <h1>{title}</h1>
        {onClose ? (
          <button type="button" className="icon-button" aria-label={`Close ${title.toLowerCase()}`} autoFocus onClick={onClose}>
            <Icon name="close" />
          </button>
        ) : null}
      </header>
      <div className="tabs" role="tablist" aria-label={title} onKeyDown={onTabKey}>
        {tabs.map((t) => (
          <button key={t} id={`tab-${t}`} type="button" role="tab" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} aria-controls="tab-panel" onClick={() => onTab(t)}>
            {labels[t]}
          </button>
        ))}
      </div>
      <div id="tab-panel" className="box" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {children}
      </div>
    </section>
  );
};
