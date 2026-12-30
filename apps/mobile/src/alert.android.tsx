import React, { useEffect, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import {
  AlertDialog,
  Column,
  FlowRow,
  OutlinedTextField,
  Text as NativeText,
  TextButton,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import type { Alert as SystemAlert, AlertButton, AlertOptions } from 'react-native';
import { ComposeHost } from './compose.android';
import { useColors } from './theme';

type Question = {
  id: number;
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AlertOptions;
  /** Asks for a line of text and passes it to the button. */
  input?: { value: string; keyboard?: string };
};

let waiting: Question[] = [];
let count = 0;
const listeners = new Set<() => void>();
function change(next: Question[]) {
  waiting = next;
  for (const listener of listeners) listener();
}
const ask = (question: Omit<Question, 'id'>) => {
  Keyboard.dismiss();
  change([...waiting, { ...question, id: ++count }]);
};

/**
 * The system alert as a Material dialog in the app's colours. React Native's own is
 * the older AppCompat one, and drops every button after the third.
 */
export const Alert: Pick<typeof SystemAlert, 'alert' | 'prompt'> = {
  alert: (title, message, buttons, options) =>
    ask({
      title,
      message,
      options,
      buttons: buttons?.length ? [...buttons] : [{ text: 'OK' }],
    }),
  prompt: (title, message, answer, _type, value = '', keyboard) =>
    ask({
      title,
      message,
      input: { value, keyboard },
      buttons:
        typeof answer === 'function'
          ? [
              { text: 'Cancel', style: 'cancel' },
              { text: 'OK', onPress: (text?: string) => answer(text ?? '') },
            ]
          : (answer ?? [{ text: 'OK' }]),
    }),
};

/** Draws the open alert. One, above everything else in the app. */
export function AlertHost() {
  const [question, setQuestion] = useState(waiting[0]);
  useEffect(() => {
    const listener = () => setQuestion(waiting[0]);
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return question ? <Dialog key={question.id} question={question} /> : null;
}

function Dialog({ question }: { question: Question }) {
  const colors = useColors();
  const { title, message, buttons, options, input } = question;
  const text = useNativeState(input?.value ?? '');
  const close = (button?: AlertButton) => {
    change(waiting.filter((item) => item.id !== question.id));
    (button?.onPress as ((value?: string) => void) | undefined)?.(input ? text.value : undefined);
  };
  const dismiss = () => {
    const cancel = buttons.find((button) => button.style === 'cancel');
    if (cancel) return close(cancel);
    // A question without a way out waits for its answer, as on iOS.
    if (buttons.length > 1 && !options?.cancelable) return;
    close();
    options?.onDismiss?.();
  };
  // Material puts what is asked for at the end and the way out before it. More than
  // two stack instead, with the way out last.
  const stacked = buttons.length > 2;
  const cancels = buttons.filter((button) => button.style === 'cancel');
  const actions = buttons.filter((button) => button.style !== 'cancel');
  const ordered = stacked ? [...actions, ...cancels] : [...cancels, ...actions];
  const choices = ordered.map((button, index) => (
    <TextButton
      key={index}
      onClick={() => close(button)}
      colors={{
        contentColor:
          button.style === 'destructive'
            ? colors.danger
            : button.style === 'cancel'
              ? colors.ink
              : colors.accent,
      }}
    >
      <NativeText style={{ typography: 'labelLarge', fontWeight: '600' }}>
        {button.text ?? 'OK'}
      </NativeText>
    </TextButton>
  ));
  return (
    <ComposeHost style={styles.anchor} pointerEvents="none">
      <AlertDialog
        onDismissRequest={dismiss}
        tonalElevation={0}
        colors={{
          containerColor: colors.raised,
          titleContentColor: colors.ink,
          textContentColor: colors.muted,
        }}
      >
        <AlertDialog.Title>
          <NativeText style={{ typography: 'headlineSmall', fontWeight: '600' }}>
            {title}
          </NativeText>
        </AlertDialog.Title>
        {(message || input) && (
          <AlertDialog.Text>
            {input ? (
              <OutlinedTextField
                autoFocus
                singleLine
                value={text}
                keyboardOptions={{
                  keyboardType: input.keyboard === 'email-address' ? 'email' : 'text',
                  capitalization: 'none',
                  autoCorrectEnabled: false,
                  imeAction: 'done',
                }}
                keyboardActions={{ onDone: () => close(actions.at(-1)) }}
                colors={{
                  focusedIndicatorColor: colors.accent,
                  cursorColor: colors.accent,
                  focusedTextColor: colors.ink,
                  unfocusedTextColor: colors.ink,
                }}
                modifiers={[fillMaxWidth()]}
              />
            ) : (
              <NativeText style={{ typography: 'bodyMedium' }}>{message}</NativeText>
            )}
          </AlertDialog.Text>
        )}
        <AlertDialog.ConfirmButton>
          {stacked ? (
            <Column horizontalAlignment="end">{choices}</Column>
          ) : (
            <FlowRow horizontalArrangement="end">{choices}</FlowRow>
          )}
        </AlertDialog.ConfirmButton>
      </AlertDialog>
    </ComposeHost>
  );
}

const styles = StyleSheet.create({ anchor: { position: 'absolute', width: 1, height: 1 } });
