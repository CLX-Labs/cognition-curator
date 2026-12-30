import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('react-native', async () => ({
  ...(await import('./native-doubles')).appearance,
  Image: (props: object) => React.createElement('image', props),
  View: ({ children, ...props }: any) => React.createElement('view', props, children),
  Text: ({ children, ...props }: any) => React.createElement('text', props, children),
  StyleSheet: {
    absoluteFill: {},
    create: (value: unknown) => value,
    flatten: (value: any) => Object.assign({}, ...[value].flat(Infinity)),
  },
}));
import { DeckCover } from '../src/deck-cover';
let renderer: ReactTestRenderer | null = null;
const deck = { id: 'deck', name: 'Italian for travel', color: '#E7ED9B', icon: '📚' };
const cover = (imageDataUrl: string) =>
  React.createElement(DeckCover, { deck: { ...deck, imageDataUrl }, width: 100 });
const image = () => renderer!.root.findAllByType('image')[0]!;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(async () => {
  if (renderer) await act(async () => renderer!.unmount());
  renderer = null;
  vi.unstubAllGlobals();
});
it('falls back to the drawing if a cover cannot decode and accepts a different replacement', async () => {
  const photo = 'data:image/jpeg;base64,/9j/2Q==';
  await act(async () => {
    renderer = create(cover(photo));
  });
  expect(image().props.source.uri).toBe(photo);
  await act(async () => {
    image().props.onError();
  });
  expect(image().props.source).not.toHaveProperty('uri');
  const replacement = 'data:image/jpeg;base64,/9j/AA/2Q==';
  await act(async () => {
    renderer!.update(cover(replacement));
  });
  expect(image().props.source.uri).toBe(replacement);
});
it('never fetches a remote cover URL from malformed local or legacy data', async () => {
  await act(async () => {
    renderer = create(cover('https://unexpected.example/image.jpg'));
  });
  expect(image().props.source).not.toHaveProperty('uri');
});
