import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { DemoProductDefinition } from './products';

type Context = OffscreenCanvasRenderingContext2D;

const FONT = '-apple-system, "Segoe UI", Roboto, system-ui, sans-serif';

const CAPTIONS = [
  'Общий вид',
  'Вид сбоку',
  'Детали',
  'Материал',
  'Размерная сетка',
  'На модели',
  'Цвета',
  'Упаковка',
  'Уход',
  'Сертификат',
];

export const captionFor = (index: number) => CAPTIONS[(index - 1) % CAPTIONS.length] ?? '';

/** The product's Tabler icon (MIT) rendered to an image once, then drawn at any size. */
export async function loadIcon(product: DemoProductDefinition) {
  const svg = renderToStaticMarkup(
    createElement(product.icon, { size: 512, stroke: 1.1, color: `hsl(${product.hue} 45% 26%)` }),
  );
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

/** Deterministic pseudo-random numbers, so regenerating gives the same pictures. */
const random = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

function wrapText(ctx: Context, text: string, maxWidth: number, maxLines: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function roundRect(ctx: Context, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function background(ctx: Context, w: number, h: number, hue: number, seed: number) {
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, `hsl(${hue} 72% 95%)`);
  gradient.addColorStop(1, `hsl(${hue + 28} 62% 80%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  const next = random(seed);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(next() * w, next() * h, (0.25 + next() * 0.35) * w, 0, Math.PI * 2);
    ctx.fillStyle = 'hsl(0 0% 100% / 0.28)';
    ctx.fill();
  }
}

function sizeTable(ctx: Context, w: number, h: number, hue: number) {
  const u = w / 100;
  const rows = [
    ['Размер', 'Длина', 'Ширина'],
    ['S', '64', '52'],
    ['M', '67', '55'],
    ['L', '70', '58'],
    ['XL', '73', '61'],
  ];
  const x = 12 * u;
  const y = h * 0.22;
  const cellW = 25.3 * u;
  const cellH = 11 * u;
  ctx.fillStyle = 'hsl(0 0% 100% / 0.85)';
  roundRect(ctx, x - 2 * u, y - 2 * u, cellW * 3 + 4 * u, cellH * rows.length + 4 * u, 3 * u);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  rows.forEach((row, r) => {
    row.forEach((cell, c) => {
      ctx.font = `${r === 0 ? 700 : 500} ${4.2 * u}px ${FONT}`;
      ctx.fillStyle = r === 0 ? `hsl(${hue} 45% 30%)` : 'hsl(0 0% 20%)';
      ctx.fillText(cell, x + cellW * c + cellW / 2, y + cellH * r + cellH / 2);
    });
  });
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}

/** One product photo: same composition at any size, varied per photo index. */
export function drawPhoto(
  ctx: Context,
  w: number,
  h: number,
  product: DemoProductDefinition,
  icon: HTMLImageElement,
  index: number,
) {
  const u = w / 100;
  const hue = product.hue + (index % 4) * 8;
  const caption = captionFor(index);
  background(ctx, w, h, hue, (product.article % 1000) + index * 97);

  if (caption === 'Материал') {
    ctx.save();
    ctx.strokeStyle = `hsl(${hue} 40% 40% / 0.12)`;
    ctx.lineWidth = 2.5 * u;
    for (let x = -h; x < w; x += 7 * u) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + h, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (caption === 'Размерная сетка') {
    sizeTable(ctx, w, h, hue);
  } else {
    const zoomed = caption === 'Детали';
    const size = w * (zoomed ? 0.95 : 0.64);
    ctx.save();
    ctx.translate(w / 2, h * 0.47);
    ctx.rotate((((index % 5) - 2) * 6 * Math.PI) / 180);
    ctx.drawImage(icon, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // Centered: in the app's grid the selection checkbox covers the top-left corner.
  ctx.fillStyle = `hsl(${hue} 40% 25%)`;
  ctx.font = `700 ${4 * u}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(product.brand.toUpperCase(), w / 2, 9 * u);
  ctx.textAlign = 'start';

  const counter = `${index} / ${product.photoCount}`;
  ctx.font = `600 ${3.6 * u}px ${FONT}`;
  const counterWidth = ctx.measureText(counter).width + 5 * u;
  ctx.fillStyle = 'hsl(0 0% 100% / 0.8)';
  roundRect(ctx, w - counterWidth - 5 * u, 4.5 * u, counterWidth, 7 * u, 3.5 * u);
  ctx.fill();
  ctx.fillStyle = 'hsl(0 0% 20%)';
  ctx.fillText(counter, w - counterWidth - 2.5 * u, 9.4 * u);

  ctx.font = `700 ${6 * u}px ${FONT}`;
  const lines = wrapText(ctx, product.title, w - 12 * u, 2);
  const titleTop = h - 10 * u - lines.length * 7.2 * u;
  ctx.fillStyle = 'hsl(0 0% 12%)';
  lines.forEach((line, i) => ctx.fillText(line, 6 * u, titleTop + i * 7.2 * u));

  ctx.font = `600 ${3.8 * u}px ${FONT}`;
  const chipWidth = ctx.measureText(caption).width + 5 * u;
  ctx.fillStyle = `hsl(${hue} 55% 35%)`;
  roundRect(ctx, 6 * u, h - 8 * u, chipWidth, 6 * u, 3 * u);
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.fillText(caption, 8.5 * u, h - 3.7 * u);
}

/** A frame of the demo video: the product "turning" with a progress bar and a timer. */
export function drawVideoFrame(
  ctx: Context,
  w: number,
  h: number,
  product: DemoProductDefinition,
  icon: HTMLImageElement,
  progress: number,
  seconds: number,
) {
  const u = w / 100;
  const hue = product.hue + progress * 40;
  background(ctx, w, h, hue, product.article % 1000);

  const wave = Math.sin(progress * Math.PI * 4);
  const size = w * (0.62 + 0.05 * Math.sin(progress * Math.PI * 2));
  ctx.save();
  ctx.translate(w / 2, h * 0.46 + wave * 2 * u);
  ctx.rotate(Math.sin(progress * Math.PI * 2) * 0.14);
  ctx.scale(Math.cos(progress * Math.PI * 2) * 0.25 + 0.75, 1);
  ctx.drawImage(icon, -size / 2, -size / 2, size, size);
  ctx.restore();

  ctx.fillStyle = `hsl(${hue} 40% 25%)`;
  ctx.font = `700 ${4 * u}px ${FONT}`;
  ctx.fillText(product.brand.toUpperCase(), 6 * u, 9 * u);
  ctx.font = `600 ${4 * u}px ${FONT}`;
  ctx.fillText('Видеообзор · 360°', 6 * u, 15 * u);

  ctx.fillStyle = 'hsl(0 0% 12%)';
  ctx.font = `700 ${6 * u}px ${FONT}`;
  wrapText(ctx, product.title, w - 12 * u, 2).forEach((line, i) =>
    ctx.fillText(line, 6 * u, h - 22 * u + i * 7.2 * u),
  );

  ctx.fillStyle = 'hsl(0 0% 100% / 0.6)';
  roundRect(ctx, 6 * u, h - 8 * u, w - 12 * u, 2 * u, u);
  ctx.fill();
  ctx.fillStyle = `hsl(${hue} 55% 40%)`;
  roundRect(ctx, 6 * u, h - 8 * u, (w - 12 * u) * progress, 2 * u, u);
  ctx.fill();
  ctx.font = `600 ${3.6 * u}px ${FONT}`;
  ctx.fillStyle = 'hsl(0 0% 20%)';
  ctx.fillText(`0:${String(Math.floor(seconds)).padStart(2, '0')}`, w - 16 * u, h - 11 * u);
}
