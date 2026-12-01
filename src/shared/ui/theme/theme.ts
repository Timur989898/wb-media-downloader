import { Badge, createTheme, type MantineColorsTuple } from '@mantine/core';

const brand: MantineColorsTuple = [
  '#f5ecff',
  '#e5d4fe',
  '#c7a6fb',
  '#a875f9',
  '#8e4cf7',
  '#7e32f6',
  '#7624f7',
  '#6418dc',
  '#5913c5',
  '#4c0cae',
];

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: { light: 6, dark: 5 },
  colors: { brand },
  defaultRadius: 'md',
  cursorType: 'pointer',
  headings: {
    fontWeight: '700',
  },
  components: {
    // Mantine badges are uppercase by default, which reads as shouting in Russian UI copy.
    Badge: Badge.extend({ defaultProps: { tt: 'none' } }),
  },
});
