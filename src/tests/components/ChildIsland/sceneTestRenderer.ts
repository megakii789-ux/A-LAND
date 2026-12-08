import React from 'react';

type ElementProps = Record<string, unknown> & { children?: React.ReactNode };
export type SceneElement = React.ReactElement<ElementProps>;
type Hook = { value?: unknown; deps?: React.DependencyList; cleanup?: (() => void) | void };

// Match the existing Node-only component tests without adding DOM dependencies.
// Exercise real scene handlers, state updates and effect cleanup; child artwork stays opaque.
export function renderScene<P>(component: React.FC<P>, initialProps: P) {
  const internals = (React as unknown as {
    __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: { H: unknown };
  }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const hooks: Hook[] = [];
  let index = 0;
  let props = initialProps;
  let tree: React.ReactNode;
  let dirty = false;
  let effects: Array<() => void> = [];
  const dispatcher = {
    useState<T>(initial: T | (() => T)) {
      const slot = index++;
      if (!hooks[slot]) hooks[slot] = { value: typeof initial === 'function' ? (initial as () => T)() : initial };
      const cell = hooks[slot];
      return [cell.value as T, (next: React.SetStateAction<T>) => {
        const value = typeof next === 'function' ? (next as (prev: T) => T)(cell.value as T) : next;
        if (!Object.is(value, cell.value)) { cell.value = value; dirty = true; }
      }];
    },
    useRef<T>(initial: T) {
      const slot = index++;
      if (!hooks[slot]) hooks[slot] = { value: { current: initial } };
      return hooks[slot].value as React.RefObject<T>;
    },
    useEffect(create: () => (() => void) | void, deps?: React.DependencyList) {
      const slot = index++;
      const previous = hooks[slot];
      if (previous && deps && previous.deps && deps.length === previous.deps.length &&
          deps.every((dep, i) => Object.is(dep, previous.deps![i]))) return;
      const cell: Hook = { deps, cleanup: previous?.cleanup };
      hooks[slot] = cell;
      effects.push(() => { cell.cleanup?.(); cell.cleanup = create(); });
    },
  };
  function rerender(nextProps = props) {
    props = nextProps;
    for (let pass = 0; pass < 20; pass++) {
      index = 0;
      dirty = false;
      const previous = internals.H;
      internals.H = dispatcher;
      try {
        const rendered = component(props);
        if (rendered instanceof Promise) throw new Error('Only synchronous scene components are supported');
        tree = rendered;
      } finally { internals.H = previous; }
      const pending = effects;
      effects = [];
      pending.forEach(run => run());
      if (!dirty) return;
    }
    throw new Error('Scene did not settle after effects');
  }
  function all(predicate: (element: SceneElement) => boolean, node: React.ReactNode = tree): SceneElement[] {
    if (Array.isArray(node)) return node.flatMap(child => all(predicate, child));
    if (!React.isValidElement<ElementProps>(node)) return [];
    return [...(predicate(node) ? [node] : []), ...all(predicate, node.props.children ?? null)];
  }
  function label(name: string) {
    const element = all(node => node.props['aria-label'] === name)[0];
    if (!element) throw new Error(`Missing scene control: ${name}`);
    return element;
  }
  function testId(id: string) { return all(node => node.props['data-testid'] === id)[0]; }
  function click(element: SceneElement) {
    if (element.props.disabled) throw new Error('Cannot click disabled control');
    const handler = element.props.onClick as (() => void) | undefined;
    if (!handler) throw new Error('No click handler');
    handler(); rerender();
  }
  function change(element: SceneElement, value: string | boolean) {
    const handler = element.props.onChange as (event: { target: { value?: string; checked?: boolean } }) => void;
    handler({ target: typeof value === 'boolean' ? { checked: value } : { value } });
    rerender();
  }
  function text(node: React.ReactNode = tree): string {
    if (Array.isArray(node)) return node.map(child => text(child)).join('');
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    return React.isValidElement<ElementProps>(node) ? text(node.props.children ?? null) : '';
  }
  function unmount() { hooks.forEach(cell => cell.cleanup?.()); hooks.length = 0; tree = null; }
  rerender();
  return { rerender, all, label, testId, click, change, text, unmount };
}
