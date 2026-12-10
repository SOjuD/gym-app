import type { Range } from '../types';

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatRange = (range: Range) =>
  range.min === range.max ? String(range.min) : range.min + '–' + range.max;
