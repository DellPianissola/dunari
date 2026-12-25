import { type ReactNode, useLayoutEffect } from 'react';
import { Info } from './Info';
import { slot, slotMotion } from '../motion/slotMotion';

const useHeaderMotion = slotMotion();
const HEIGHT = '--dunari-page-header';

interface Props {
  title: string;
  nav: ReactNode;
  tools?: ReactNode;
  action?: ReactNode;
}

export function PageHeader({ title, nav, tools, action }: Props) {
  const header = useHeaderMotion<HTMLElement>();
  useLayoutEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const { style } = document.documentElement;
    const measure = () => style.setProperty(HEIGHT, `${bar.offsetHeight}px`);
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(bar);
    return () => watcher.disconnect();
  }, [header]);
  return (
    <header ref={header} className="dunari-page-header">
      <h1 {...slot(`title:${title}`)}>{title}</h1>
      <div className="dunari-page-slot" {...slot('nav')}>
        {nav}
      </div>
      {(tools || action) && (
        <div className="dunari-page-action">
          {tools}
          {action && (
            <div className="dunari-page-slot" {...slot('action')}>
              {action}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export function Card({
  title,
  info,
  action,
  children,
  className,
}: {
  title?: string;
  info?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`dunari-card ${className ?? ''}`.trim()}>
      {title && (
        <header>
          {info ? (
            <div className="dunari-explained">
              <h2>{title}</h2>
              <Info about={title} text={info} />
            </div>
          ) : (
            <h2>{title}</h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
