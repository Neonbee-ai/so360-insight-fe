import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { FunnelChartComponent } from './FunnelChart';
import { renderCustomLabel } from './PieChart';

describe('Funnel bars', () => {
  describe('Given three stages', () => {
    it('When rendered / Then each bar is a soft tint that page text stays readable on', () => {
      const data = [{ name: 'Lead', value: 100 }, { name: 'Qualified', value: 60 }, { name: 'Won', value: 20 }];
      const html = renderToStaticMarkup(<FunnelChartComponent data={data} />);
      const alphas = [...html.matchAll(/background-color:rgb\(var\(--nb-chart-1\) \/ ([\d.]+)\)/g)].map((m) => Number(m[1]));
      expect(alphas).toEqual([0.3, 0.2, 0.12]);
      expect(html).toContain('text-fg');
    });
  });
});

describe('Pie labels', () => {
  const slice = { cx: 100, cy: 100, midAngle: 0, innerRadius: 60, outerRadius: 100 };
  describe('Given a slice label', () => {
    it('When rendered / Then page text is outlined in the card colour', () => {
      const html = renderToStaticMarkup(<svg>{renderCustomLabel({ ...slice, percent: 0.4 })}</svg>);
      expect(html).toContain('fill="rgb(var(--nb-fg))"');
      expect(html).toContain('stroke="rgb(var(--nb-surface))"');
      expect(html).toContain('paint-order="stroke"');
      expect(html).toContain('40%');
    });
    it('When the slice is under 5% / Then no label is drawn', () => {
      expect(renderCustomLabel({ ...slice, percent: 0.04 })).toBeNull();
    });
  });
});
