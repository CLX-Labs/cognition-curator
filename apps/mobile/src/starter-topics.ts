import { palettes } from './covers';

/** Ideas offered to someone with an empty library. Tapping one starts it in Create. */
export const starterTopics = [
  { topic: 'Italian for travel', color: palettes.red.ground },
  { topic: 'Coffee basics', color: palettes.green.ground },
  { topic: 'World capitals', color: palettes.blue.ground },
  { topic: 'Human anatomy', color: palettes.pink.ground },
  { topic: 'Music theory', color: palettes.yellow.ground },
];
export const starterColor = (topic: string) =>
  starterTopics.find((starter) => starter.topic === topic)?.color;
