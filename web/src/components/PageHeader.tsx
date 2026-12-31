import { type ReactNode, useLayoutEffect } from 'react';
import { HideValues } from './HideValues';
import { Info } from './Info';
import type { TourStepKey } from '@dunari/core/lib/tour';
import { slot, slotMotion } from '../motion/slotMotion';
import { tourTarget } from './Tour';

const useHeaderMotion = slotMotion();
const HEIGHT = '--dunari-page-header';

interface Props {
  title: string;
  nav: ReactNode;
  tools?: ReactNode;
  action?: ReactNode;
  tour?: { nav: TourStepKey; action: TourStepKey };
  eye?: boolean;
}

export function PageHeader({
  title,
  nav,
  tools,
  action,
  tour,
  eye = true,
}: Props) {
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
      <div
        className="dunari-page-slot"
        {...slot('nav')}
        {...(tour && tourTarget(tour.nav))}
      >
        {nav}
      </div>
      <div className="dunari-page-action">
        {eye && <HideValues />}
        {tools}
        {action && (
          <div
            className="dunari-page-slot"
            {...slot('action')}
            {...(tour && tourTarget(tour.action))}
          >
            {action}
          </div>
        )}
      </div>
    </header>
  );
}

export function Card({
  title,
  info,
  action,
  children,
  className,
  tour,
}: {
  title?: string;
  info?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  tour?: TourStepKey;
}) {
  return (
    <section
      className={`dunari-card ${className ?? ''}`.trim()}
      {...(tour && tourTarget(tour))}
    >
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
