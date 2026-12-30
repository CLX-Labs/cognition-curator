import { beforeEach, expect, it, vi } from 'vitest';

const rig = vi.hoisted(() => ({
  stored: new Map<string, string>(),
  broken: false,
  shown: [] as string[],
}));
vi.mock('react-native', () => ({
  Appearance: { setColorScheme: (scheme: string) => rig.shown.push(scheme) },
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => {
      if (rig.broken) throw new Error('database is locked');
      return rig.stored.get(key) ?? null;
    },
    setItemSync: (key: string, value: string) => rig.stored.set(key, value),
  },
}));
import { chooseAppearance, restoreAppearance, savedAppearance } from '../src/appearance';

beforeEach(() => {
  rig.stored.clear();
  rig.broken = false;
  rig.shown = [];
});

it('keeps a choice for the next launch and hands control back to the system', () => {
  chooseAppearance('dark');
  restoreAppearance();
  expect(rig.shown).toEqual(['dark', 'dark']);

  chooseAppearance('system');
  expect(rig.shown.at(-1)).toBe('unspecified');
  expect(savedAppearance()).toBe('system');
});

it('follows the system when nothing usable is saved', () => {
  rig.stored.set('appearance', 'sepia');
  restoreAppearance();
  rig.broken = true;
  restoreAppearance();
  expect(rig.shown).toEqual([]);
});
