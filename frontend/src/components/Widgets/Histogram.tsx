import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { D3Container } from './D3Container';
import { useTransformedHistory } from '../../hooks/useTransformedData';
import { useDataStore } from '../../stores';
import type { WidgetConfig } from '../../types';

interface HistogramProps {
  widget: WidgetConfig;
}

const MARGIN = { top: 20, right: 20, bottom: 30, left: 40 };

export function Histogram({ widget }: HistogramProps) {
  const maxPoints = (widget.options.windowSize as number) || 200;
  const bins = (widget.options.bins as number) || 20;
  const color = (widget.options.color as string) || '#f5c2e7';

  const history = useTransformedHistory(widget, maxPoints);
  const clearSource = useDataStore((s) => s.clearSource);

  const handleReset = () => {
    clearSource(widget.source_id);
  };

  return (
    <div style={{ height: '100%', position: 'relative' }}>
      <button
        onClick={handleReset}
        style={{
          position: 'absolute',
          top: 4,
          right: 4,
          zIndex: 10,
          padding: '2px 8px',
          fontSize: '11px',
          background: '#313244',
          border: '1px solid #45475a',
          borderRadius: '4px',
          color: '#cdd6f4',
          cursor: 'pointer',
        }}
        title="Reset histogram data"
      >
        Reset
      </button>
      <D3Container>
        {({ width, height }) => (
          <HistogramSVG
            width={width}
            height={height}
            data={history}
            bins={bins}
            color={color}
          />
        )}
      </D3Container>
    </div>
  );
}

interface HistogramSVGProps {
  width: number;
  height: number;
  data: { timestamp: number; value: unknown }[];
  bins: number;
  color: string;
}

function HistogramSVG({ width, height, data, bins, color }: HistogramSVGProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const innerWidth = width - MARGIN.left - MARGIN.right;
    const innerHeight = height - MARGIN.top - MARGIN.bottom;

    // Extract numeric values
    const values = data
      .map((d) => (typeof d.value === 'number' ? d.value : parseFloat(String(d.value))))
      .filter((v) => !isNaN(v));

    if (values.length === 0) return;

    // Create histogram bins
    const xExtent = d3.extent(values) as [number, number];
    const xPadding = (xExtent[1] - xExtent[0]) * 0.05 || 1;

    const xScale = d3
      .scaleLinear()
      .domain([xExtent[0] - xPadding, xExtent[1] + xPadding])
      .range([0, innerWidth]);

    const histogram = d3
      .bin()
      .domain(xScale.domain() as [number, number])
      .thresholds(xScale.ticks(bins));

    const binnedData = histogram(values);

    const yScale = d3
      .scaleLinear()
      .domain([0, d3.max(binnedData, (d) => d.length) || 1])
      .range([innerHeight, 0]);

    const g = svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

    // Axes
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .attr('color', '#6c7086')
      .call(d3.axisBottom(xScale).ticks(5));

    g.append('g')
      .attr('color', '#6c7086')
      .call(d3.axisLeft(yScale).ticks(5));

    // Bars
    g.selectAll('rect')
      .data(binnedData)
      .enter()
      .append('rect')
      .attr('x', (d) => xScale(d.x0 ?? 0) + 1)
      .attr('y', (d) => yScale(d.length))
      .attr('width', (d) => Math.max(0, xScale(d.x1 ?? 0) - xScale(d.x0 ?? 0) - 2))
      .attr('height', (d) => innerHeight - yScale(d.length))
      .attr('fill', color)
      .attr('opacity', 0.8);

    // Stats text
    const mean = d3.mean(values) ?? 0;
    const std = d3.deviation(values) ?? 0;

    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', 15)
      .attr('text-anchor', 'end')
      .attr('fill', '#a6adc8')
      .attr('font-size', '10px')
      .attr('font-family', 'monospace')
      .text(`μ=${mean.toFixed(2)} σ=${std.toFixed(2)} n=${values.length}`);

  }, [width, height, data, bins, color]);

  if (data.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: '#6c7086',
        }}
      >
        Waiting for data...
      </div>
    );
  }

  return <svg ref={svgRef} width={width} height={height} />;
}
