import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { D3Container } from './D3Container';
import { useTransformedHistory } from '../../hooks/useTransformedData';
import type { WidgetConfig } from '../../types';

interface LineChartProps {
  widget: WidgetConfig;
}

const MARGIN = { top: 20, right: 20, bottom: 30, left: 50 };

export function LineChart({ widget }: LineChartProps) {
  const maxPoints = (widget.options.windowSize as number) || 100;
  const color = (widget.options.color as string) || '#89b4fa';
  const showGrid = widget.options.showGrid !== false;

  const history = useTransformedHistory(widget, maxPoints);

  return (
    <D3Container>
      {({ width, height }) => (
        <LineChartSVG
          width={width}
          height={height}
          data={history}
          color={color}
          showGrid={showGrid}
        />
      )}
    </D3Container>
  );
}

interface LineChartSVGProps {
  width: number;
  height: number;
  data: { timestamp: number; value: unknown }[];
  color: string;
  showGrid: boolean;
}

function LineChartSVG({ width, height, data, color, showGrid }: LineChartSVGProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const innerWidth = width - MARGIN.left - MARGIN.right;
    const innerHeight = height - MARGIN.top - MARGIN.bottom;

    // Extract numeric values
    const numericData = data
      .map((d) => ({
        timestamp: d.timestamp,
        value: typeof d.value === 'number' ? d.value : parseFloat(String(d.value)),
      }))
      .filter((d) => !isNaN(d.value));

    if (numericData.length === 0) return;

    // Scales
    const xExtent = d3.extent(numericData, (d) => d.timestamp) as [number, number];
    const yExtent = d3.extent(numericData, (d) => d.value) as [number, number];

    // Add padding to y extent
    const yPadding = (yExtent[1] - yExtent[0]) * 0.1 || 1;
    const yMin = yExtent[0] - yPadding;
    const yMax = yExtent[1] + yPadding;

    const xScale = d3.scaleLinear().domain(xExtent).range([0, innerWidth]);
    const yScale = d3.scaleLinear().domain([yMin, yMax]).range([innerHeight, 0]);

    const g = svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

    // Grid
    if (showGrid) {
      g.append('g')
        .attr('class', 'grid')
        .attr('opacity', 0.1)
        .call(
          d3
            .axisLeft(yScale)
            .tickSize(-innerWidth)
            .tickFormat(() => '')
        );
    }

    // Axes
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .attr('color', '#6c7086')
      .call(
        d3.axisBottom(xScale)
          .ticks(5)
          .tickFormat((d) => {
            const date = new Date(d.valueOf() * 1000);
            return date.toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            });
          })
      );

    g.append('g')
      .attr('color', '#6c7086')
      .call(d3.axisLeft(yScale).ticks(5));

    // Line
    const line = d3
      .line<{ timestamp: number; value: number }>()
      .x((d) => xScale(d.timestamp))
      .y((d) => yScale(d.value))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(numericData)
      .attr('fill', 'none')
      .attr('stroke', color)
      .attr('stroke-width', 2)
      .attr('d', line);

    // Latest point indicator
    const latest = numericData[numericData.length - 1];
    g.append('circle')
      .attr('cx', xScale(latest.timestamp))
      .attr('cy', yScale(latest.value))
      .attr('r', 4)
      .attr('fill', color);

  }, [width, height, data, color, showGrid]);

  if (data.length === 0) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: '#6c7086'
      }}>
        Waiting for data...
      </div>
    );
  }

  return <svg ref={svgRef} width={width} height={height} />;
}
