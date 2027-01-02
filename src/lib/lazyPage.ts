/**
 * Časti appky, ktoré sa sťahujú zvlášť (obrazovky, okná, hlasový režim), a ich tiché stiahnutie po štarte.
 *
 * Už stiahnutá časť sa vykreslí hneď v tom istom kroku. Obyčajný lazy() by aj vtedy najprv ukázal prázdno a React
 * by s obsahom čakal až 300 ms – pri prechode by prebehla prázdna stránka a okno by po ťuknutí meškalo.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export const loaders: (() => Promise<unknown>)[] = [];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPart<M extends Record<string, any>, N extends keyof M>(load: () => Promise<M>, name: N): LazyExoticComponent<M[N]> {
  let mod: M | undefined;
  const keep = () => load().then((m) => (mod = m));
  loaders.push(keep);
  type Part = Promise<{ default: M[N] }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return lazy<ComponentType<any>>(
    (() => (mod ? { then: (ok: (v: { default: M[N] }) => void) => ok({ default: mod![name] }) } : keep().then((m) => ({ default: m[name] })))) as () => Part,
  ) as LazyExoticComponent<M[N]>;
}
