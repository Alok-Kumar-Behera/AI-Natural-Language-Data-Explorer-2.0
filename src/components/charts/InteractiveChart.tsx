
import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ChartPayload, ChartType } from '../../types/analytics';
import { formatNumber } from '../../utils/previewAnalytics';

const CHART_COLORS = ['#1D4ED8', '#0F766E', '#D97706', '#4F46E5', '#475569', '#0284C7'];

const CHART_LABELS: Record<ChartType, string> = {
  bar: 'Bar',
  horizontal_bar: 'Horizontal Bar',
  line: 'Line',
  area: 'Area',
  pie: 'Pie',
  donut: 'Donut',
  scatter: 'Scatter',
  histogram: 'Histogram',
  heatmap: 'Heatmap',
};

interface InteractiveChartProps {
  chart: ChartPayload;
  allowTypeSwitch?: boolean;
  height?: number;
}

export const InteractiveChart: React.FC<InteractiveChartProps> = ({
  chart,
  allowTypeSwitch = true,
  height = 340,
}) => {
  const [selectedType, setSelectedType] = useState<ChartType>(chart.type);

  React.useEffect(() => {
    setSelectedType(chart.type);
  }, [chart]);

  const compatibleTypes = useMemo<ChartType[]>(() => {
    if (chart.type === 'scatter') return ['scatter'];
    if (chart.type === 'histogram') return ['histogram', 'bar', 'line'];
    if (chart.type === 'heatmap') return ['heatmap', 'bar'];
    if (chart.type === 'area' || chart.type === 'line') return ['area', 'line', 'bar'];
    return ['bar', 'horizontal_bar', 'donut', 'pie', 'line'];
  }, [chart.type]);

  const formatTick = (val: unknown) => {
    if (typeof val === 'number') {
      if (Math.abs(val) >= 1000000) {
        return `${chart.valuePrefix ?? ''}${(val / 1000000).toFixed(1)}M`;
      }

      if (Math.abs(val) >= 1000) {
        return `${chart.valuePrefix ?? ''}${(val / 1000).toFixed(1)}k`;
      }

      return `${chart.valuePrefix ?? ''}${val}${chart.valueSuffix ?? ''}`;
    }

    const str = String(val ?? '');
    return str.length > 22 ? `${str.slice(0, 21)}…` : str;
  };

  const renderTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: readonly {
      name?: unknown;
      value?: unknown;
      payload?: Record<string, unknown>;
    }[];
    label?: unknown;
  }) => {
    if (!active || !payload || payload.length === 0) return null;

    const item = payload[0];
    const rowData = item.payload ?? {};

    const displayLabel =
      label !== undefined && label !== ''
        ? String(label)
        : String(rowData[chart.xKey] ?? rowData.name ?? '');

    if (selectedType === 'scatter') {
      return (
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
          <p className="font-semibold text-slate-900">
            {String(rowData.name ?? 'Observation')}
          </p>

          <p className="mt-1 font-mono tabular-nums text-slate-600">
            {chart.xLabel}: {formatNumber(Number(rowData[chart.xKey] ?? 0))}
          </p>

          <p className="font-mono tabular-nums text-blue-700">
            {chart.yLabel}:{' '}
            {formatNumber(
              Number(rowData[chart.yKey] ?? 0),
              chart.valuePrefix,
              chart.valueSuffix
            )}
          </p>
        </div>
      );
    }

    return (
      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
        <p className="font-semibold text-slate-900">{displayLabel}</p>

        <p className="mt-1 font-mono tabular-nums text-blue-700">
          {chart.yLabel}:{' '}
          {typeof item.value === 'number'
            ? formatNumber(item.value, chart.valuePrefix, chart.valueSuffix)
            : String(item.value ?? '')}
        </p>
      </div>
    );
  };

  const renderChartBody = () => {
    if (chart.data.length === 0) {
      return (
        <div className="flex h-full items-center justify-center text-sm text-slate-500">
          No chartable data points available for this selection.
        </div>
      );
    }

    if (selectedType === 'heatmap') {
      const maxVal = Math.max(
        ...chart.data.map((d) => Number(d[chart.yKey] ?? 0)),
        1
      );

      return (
        <div className="grid grid-cols-2 gap-2 py-2 sm:grid-cols-3 md:grid-cols-4">
          {chart.data.map((item, idx) => {
            const val = Number(item[chart.yKey] ?? 0);
            const intensity = Math.max(0.12, val / maxVal);

            return (
              <div
                key={`${String(item[chart.xKey])}-${idx}`}
                className="flex flex-col justify-between rounded-lg border border-slate-200 p-3 transition-colors"
                style={{
                  backgroundColor: `rgba(29, 78, 216, ${intensity * 0.22})`,
                }}
              >
                <span className="truncate text-xs font-medium text-slate-700">
                  {String(item[chart.xKey])}
                </span>

                <span className="mt-2 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {formatNumber(val, chart.valuePrefix, chart.valueSuffix)}
                </span>
              </div>
            );
          })}
        </div>
      );
    }

    // Separate variance from other descriptive statistics.
    // Variance has a much larger numerical scale.
    const isDescriptiveStatsChart =
      chart.title.toLowerCase().includes('descriptive statistics') &&
      chart.data.some((item) =>
        String(item[chart.xKey] ?? '')
          .toLowerCase()
          .includes('variance')
      );

    if (selectedType === 'bar' && isDescriptiveStatsChart) {
      const varianceData = chart.data.filter((item) =>
        String(item[chart.xKey] ?? '')
          .toLowerCase()
          .includes('variance')
      );

      const otherStatsData = chart.data.filter(
        (item) =>
          !String(item[chart.xKey] ?? '')
            .toLowerCase()
            .includes('variance')
      );

      return (
        <div className="space-y-4">
          <div>
            <p className="mb-1 text-xs font-semibold text-slate-600">
              MRR Descriptive Statistics
            </p>

            <ResponsiveContainer width="100%" height={190}>
              <BarChart
                data={otherStatsData}
                margin={{ top: 8, right: 16, left: 8, bottom: 12 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E2E8F0"
                  vertical={false}
                />

                <XAxis
                  dataKey={chart.xKey}
                  tickFormatter={formatTick}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />

                <YAxis
                  tickFormatter={formatTick}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={64}
                />

                <Tooltip content={renderTooltip} />

                <Bar
                  dataKey={chart.yKey}
                  name={chart.yLabel}
                  fill="#1D4ED8"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <p className="mb-1 text-xs font-semibold text-slate-600">
              Variance — Separate Scale
            </p>

            <ResponsiveContainer width="100%" height={150}>
              <BarChart
                data={varianceData}
                margin={{ top: 8, right: 16, left: 8, bottom: 12 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E2E8F0"
                  vertical={false}
                />

                <XAxis
                  dataKey={chart.xKey}
                  tickFormatter={formatTick}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />

                <YAxis
                  tickFormatter={formatTick}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={80}
                />

                <Tooltip content={renderTooltip} />

                <Bar
                  dataKey={chart.yKey}
                  name="Variance"
                  fill="#0F766E"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={60}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      );
    }

    if (selectedType === 'horizontal_bar') {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart
            data={chart.data}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 16, bottom: 16 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#E2E8F0"
              horizontal={false}
            />

            <XAxis
              type="number"
              tickFormatter={formatTick}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={{ stroke: '#CBD5E1' }}
              tickLine={false}
            />

            <YAxis
              type="category"
              dataKey={chart.xKey}
              width={165}
              tickFormatter={formatTick}
              tick={{ fill: '#334155', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip content={renderTooltip} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />

            <Bar
              dataKey={chart.yKey}
              name={chart.yLabel}
              fill="#1D4ED8"
              radius={[0, 4, 4, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (selectedType === 'line') {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <LineChart
            data={chart.data}
            margin={{ top: 12, right: 24, left: 8, bottom: 20 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#E2E8F0"
              vertical={false}
            />

            <XAxis
              dataKey={chart.xKey}
              tickFormatter={formatTick}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={{ stroke: '#CBD5E1' }}
              tickLine={false}
              label={{
                value: chart.xLabel,
                position: 'insideBottom',
                offset: -12,
                fill: '#64748B',
                fontSize: 12,
              }}
            />

            <YAxis
              tickFormatter={formatTick}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={64}
            />

            <Tooltip content={renderTooltip} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />

            <Line
              type="monotone"
              dataKey={chart.yKey}
              name={chart.yLabel}
              stroke="#1D4ED8"
              strokeWidth={2.5}
              dot={{
                r: 4,
                fill: '#1D4ED8',
                strokeWidth: 2,
                stroke: '#FFFFFF',
              }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    if (selectedType === 'area') {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart
            data={chart.data}
            margin={{ top: 12, right: 24, left: 8, bottom: 20 }}
          >
            <defs>
              <linearGradient
                id="areaBlueFill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#E2E8F0"
              vertical={false}
            />

            <XAxis
              dataKey={chart.xKey}
              tickFormatter={formatTick}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={{ stroke: '#CBD5E1' }}
              tickLine={false}
              label={{
                value: chart.xLabel,
                position: 'insideBottom',
                offset: -12,
                fill: '#64748B',
                fontSize: 12,
              }}
            />

            <YAxis
              tickFormatter={formatTick}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={64}
            />

            <Tooltip content={renderTooltip} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />

            <Area
              type="monotone"
              dataKey={chart.yKey}
              name={chart.yLabel}
              stroke="#1D4ED8"
              strokeWidth={2.25}
              fill="url(#areaBlueFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    if (selectedType === 'pie' || selectedType === 'donut') {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={chart.data}
              dataKey={chart.yKey}
              nameKey={chart.xKey}
              cx="50%"
              cy="50%"
              innerRadius={selectedType === 'donut' ? 68 : 0}
              outerRadius={112}
              paddingAngle={selectedType === 'donut' ? 2 : 0}
              label={({ name, percent }) =>
                `${String(name).slice(0, 14)} (${((percent ?? 0) * 100).toFixed(0)}%)`
              }
              labelLine={{ stroke: '#94A3B8' }}
            >
              {chart.data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={CHART_COLORS[index % CHART_COLORS.length]}
                />
              ))}
            </Pie>

            <Tooltip content={renderTooltip} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    if (selectedType === 'scatter') {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <ScatterChart margin={{ top: 12, right: 24, left: 8, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />

            <XAxis
              type="number"
              dataKey={chart.xKey}
              name={chart.xLabel}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={{ stroke: '#CBD5E1' }}
              tickLine={false}
              label={{
                value: chart.xLabel,
                position: 'insideBottom',
                offset: -12,
                fill: '#64748B',
                fontSize: 12,
              }}
            />

            <YAxis
              type="number"
              dataKey={chart.yKey}
              name={chart.yLabel}
              tickFormatter={formatTick}
              tick={{ fill: '#475569', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={64}
            />

            <ZAxis range={[64, 64]} />

            <Tooltip content={renderTooltip} cursor={{ strokeDasharray: '3 3' }} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />

            <Scatter
              name={`${chart.yLabel} vs ${chart.xLabel}`}
              data={chart.data}
              fill="#1D4ED8"
            />
          </ScatterChart>
        </ResponsiveContainer>
      );
    }

    // Default Bar & Histogram
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={chart.data}
          margin={{ top: 12, right: 24, left: 8, bottom: 20 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#E2E8F0"
            vertical={false}
          />

          <XAxis
            dataKey={chart.xKey}
            tickFormatter={formatTick}
            tick={{ fill: '#475569', fontSize: 12 }}
            axisLine={{ stroke: '#CBD5E1' }}
            tickLine={false}
            label={{
              value: chart.xLabel,
              position: 'insideBottom',
              offset: -12,
              fill: '#64748B',
              fontSize: 12,
            }}
          />

          <YAxis
            tickFormatter={formatTick}
            tick={{ fill: '#475569', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={64}
          />

          <Tooltip content={renderTooltip} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />

          <Bar
            dataKey={chart.yKey}
            name={chart.yLabel}
            fill={selectedType === 'histogram' ? '#0F766E' : '#1D4ED8'}
            radius={[4, 4, 0, 0]}
            maxBarSize={44}
          />
        </BarChart>
      </ResponsiveContainer>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {chart.title}
          </h3>

          <p className="mt-0.5 text-xs text-slate-500">
            {chart.subtitle}
          </p>
        </div>

        {allowTypeSwitch && compatibleTypes.length > 1 && (
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 no-print"
            role="group"
            aria-label="Chart type selector"
          >
            {compatibleTypes.map((typeOption) => (
              <button
                key={typeOption}
                type="button"
                onClick={() => setSelectedType(typeOption)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedType === typeOption
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {CHART_LABELS[typeOption]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-full" style={{ minHeight: height }}>
        {renderChartBody()}
      </div>
    </div>
  );
};
