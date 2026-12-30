import React from 'react';
import { Choices } from './controls';
import type { PourOption } from './pour-choices';

/** Material's own answer to a short set of choices is the segmented row. */
export function PourChoices<Value extends string | number | null>({
  align: _align,
  ...props
}: {
  options: readonly PourOption<Value>[];
  selected: Value;
  onSelect(value: Value): void;
  label: string;
  align?: 'leading' | 'trailing';
}) {
  return <Choices<Value> {...props} />;
}
