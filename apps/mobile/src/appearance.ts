import { Appearance } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

/** Light or dark, as chosen on this device. It belongs to no account. */
export type AppearanceChoice = 'system' | 'light' | 'dark';
export const appearanceChoices: readonly { value: AppearanceChoice; title: string }[] = [
  { value: 'system', title: 'System' },
  { value: 'light', title: 'Light' },
  { value: 'dark', title: 'Dark' },
];

const KEY = 'appearance';

export function savedAppearance(): AppearanceChoice {
  try {
    const saved = Storage.getItemSync(KEY);
    return appearanceChoices.find(({ value }) => value === saved)?.value ?? 'system';
  } catch {
    // A preference that cannot be read must not keep the app from opening.
    return 'system';
  }
}

/** Every window follows, with its system bars, sheets, alerts and keyboard. */
function apply(choice: AppearanceChoice) {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}

/** Call before the first screen is drawn. */
export function restoreAppearance() {
  const choice = savedAppearance();
  if (choice !== 'system') apply(choice);
}

export function chooseAppearance(choice: AppearanceChoice) {
  apply(choice);
  Storage.setItemSync(KEY, choice);
}
