import { useInView } from '@/hooks/useInView';

/**
 * Fades/slides its content in the first time it scrolls into view.
 * `delay` (1–3) maps to the .d1–.d3 stagger classes. Renders as any element via `as`.
 */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const [ref, state] = useInView();
  const cls = [state === 'static' ? '' : 'rv', state === 'in' ? 'in' : '', delay ? `d${delay}` : '', className].filter(Boolean).join(' ');
  return (
    <Tag ref={ref} className={cls} {...rest}>
      {children}
    </Tag>
  );
}
