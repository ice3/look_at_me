import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { D3Container } from './D3Container';
import { useTransformedHistory } from '../../hooks/useTransformedData';
import type { WidgetConfig } from '../../types';

interface XYScatterProps {
  widget: WidgetConfig;
}

const MARGIN = { top: 20, right: 20, bottom: 30, left: 40 };

export function XYScatter({ widget }: XYScatterProps) {
  // trailLength = 1 means only current point, > 1 shows history
  const trailLength = (widget.options.trailLength as number) || 1;
  const showTrail = (widget.options.showTrail as boolean) ?? (trailLength > 1);
  const color = (widget.options.color as string) || '#a6e3a1';
  const pointSize = (widget.options.pointSize as number) || 8;
  const xField = (widget.options.xField as string) || 'x';
  const yField = (widget.options.yField as string) || 'y';

  // Fixed bounds (optional) - useful for touchpads, joysticks, etc.
  const xMin = widget.options.xMin as number | undefined;
  const xMax = widget.options.xMax as number | undefined;
  const yMin = widget.options.yMin as number | undefined;
  const yMax = widget.options.yMax as number | undefined;

  const history = useTransformedHistory(widget, trailLength);

  return (
    <D3Container>
      {({ width, height }) => (
        <XYScatterSVG
          width={width}
          height={height}
          data={history}
          color={color}
          pointSize={pointSize}
          xField={xField}
          yField={yField}
          showTrail={showTrail}
          fixedBounds={{ xMin, xMax, yMin, yMax }}
        />
      )}
    </D3Container>
  );
}

interface XYScatterSVGProps {
  width: number;
  height: number;
  data: { timestamp: number; value: unknown }[];
  color: string;
  pointSize: number;
  xField: string;
  yField: string;
  showTrail: boolean;
  fixedBounds: {
    xMin?: number;
    xMax?: number;
    yMin?: number;
    yMax?: number;
  };
}

function XYScatterSVG({
  width,
  height,
  data,
  color,
  pointSize,
  xField,
  yField,
  showTrail,
  fixedBounds,
}: XYScatterSVGProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const innerWidth = width - MARGIN.left - MARGIN.right;
    const innerHeight = height - MARGIN.top - MARGIN.bottom;

    // Extract x, y coordinates from data
    const points = data
      .map((d, i) => {
        const val = d.value as Record<string, unknown>;
        if (typeof val !== 'object' || val === null) return null;

        const x = Number(val[xField]);
        const y = Number(val[yField]);

        if (isNaN(x) || isNaN(y)) return null;

        return { x, y, index: i };
      })
      .filter((p): p is { x: number; y: number; index: number } => p !== null);

    if (points.length === 0) return;

    // Determine bounds
    let xDomain: [number, number];
    let yDomain: [number, number];

    if (fixedBounds.xMin !== undefined && fixedBounds.xMax !== undefined) {
      xDomain = [fixedBounds.xMin, fixedBounds.xMax];
    } else {
      const xExtent = d3.extent(points, (d) => d.x) as [number, number];
      const xPadding = (xExtent[1] - xExtent[0]) * 0.1 || 10;
      xDomain = [xExtent[0] - xPadding, xExtent[1] + xPadding];
    }

    if (fixedBounds.yMin !== undefined && fixedBounds.yMax !== undefined) {
      yDomain = [fixedBounds.yMin, fixedBounds.yMax];
    } else {
      const yExtent = d3.extent(points, (d) => d.y) as [number, number];
      const yPadding = (yExtent[1] - yExtent[0]) * 0.1 || 10;
      yDomain = [yExtent[0] - yPadding, yExtent[1] + yPadding];
    }

    const xScale = d3.scaleLinear().domain(xDomain).range([0, innerWidth]);
    const yScale = d3.scaleLinear().domain(yDomain).range([innerHeight, 0]);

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

    // Trail line (only if enabled and more than 1 point)
    if (showTrail && points.length > 1) {
      const line = d3
        .line<{ x: number; y: number }>()
        .x((d) => xScale(d.x))
        .y((d) => yScale(d.y))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(points)
        .attr('fill', 'none')
        .attr('stroke', color)
        .attr('stroke-width', 1.5)
        .attr('stroke-opacity', 0.4)
        .attr('d', line);

      // Historical points with opacity gradient
      const opacityScale = d3.scaleLinear().domain([0, points.length - 1]).range([0.2, 0.8]);

      g.selectAll('circle.history')
        .data(points.slice(0, -1))
        .enter()
        .append('circle')
        .attr('class', 'history')
        .attr('cx', (d) => xScale(d.x))
        .attr('cy', (d) => yScale(d.y))
        .attr('r', pointSize * 0.5)
        .attr('fill', color)
        .attr('opacity', (d) => opacityScale(d.index));
    }

    // Current point (always shown, larger and fully opaque)
    const latest = points[points.length - 1];
    g.append('circle')
      .attr('cx', xScale(latest.x))
      .attr('cy', yScale(latest.y))
      .attr('r', pointSize)
      .attr('fill', color)
      .attr('stroke', '#fff')
      .attr('stroke-width', 2);

    // Current position text
    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', 15)
      .attr('text-anchor', 'end')
      .attr('fill', '#a6adc8')
      .attr('font-size', '11px')
      .attr('font-family', 'monospace')
      .text(`(${latest.x.toFixed(1)}, ${latest.y.toFixed(1)})`);

  }, [width, height, data, color, pointSize, xField, yField, showTrail, fixedBounds]);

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
