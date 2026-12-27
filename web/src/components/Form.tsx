import type { ComponentProps } from 'react';
import { useListMotion } from '../motion/useListMotion';

export function Form(props: ComponentProps<'form'>) {
  const form = useListMotion<HTMLFormElement>();
  return <form ref={form} className="dunari-form" noValidate {...props} />;
}

export function FormRow(props: ComponentProps<'div'>) {
  const row = useListMotion<HTMLDivElement>({ inner: true });
  return <div ref={row} className="dunari-form-row" {...props} />;
}
