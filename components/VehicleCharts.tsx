'use client';

interface PricePoint {
  year?: number;
  label?: string;
  priceMillion: number;
}

interface SalesPoint {
  year?: number;
  label?: string;
  units: number;
}

export function PriceChartSVG({
  pointsData,
  isMonthly = false,
}: {
  pointsData: PricePoint[];
  isMonthly?: boolean;
}) {
  if (!Array.isArray(pointsData) || pointsData.length === 0) {
    return (
      <p className="text-xs text-gray-500 text-center py-8">
        Chưa có dữ liệu biểu đồ giá.
      </p>
    );
  }

  const data = isMonthly
    ? pointsData.map((d) => ({ ...d, label: d.label || '' }))
    : [...pointsData]
        .sort((a, b) => (a.year || 0) - (b.year || 0))
        .map((d) => ({ ...d, label: String(d.year || d.label || '') }));

  const width = 480;
  const height = 215;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 30;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const prices = data.map((d) => Number(d.priceMillion) || 0);
  const minRaw = Math.min(...prices);
  const maxRaw = Math.max(...prices);
  const spread = maxRaw - minRaw;
  const padStep = isMonthly
    ? Math.max(8, spread * 0.45)
    : Math.max(20, spread * 0.35);
  const minVal = Math.max(0, Math.floor((minRaw - padStep) / 5) * 5);
  const maxVal = Math.ceil((maxRaw + padStep) / 5) * 5;
  const range = Math.max(10, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (data.length - 1)) * chartW;
    const y =
      padTop + chartH - ((Number(d.priceMillion) - minVal) / range) * chartH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + chartH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const gridLevels = [0, 0.5, 1].map((ratio) => ({
    val: Math.round(minVal + range * ratio),
    y: padTop + chartH - ratio * chartH,
  }));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto overflow-visible select-none"
    >
      <defs>
        <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {gridLevels.map((g, idx) => (
        <g key={`pgrid-${g.val}-${idx}`}>
          <line
            x1={padLeft}
            y1={g.y.toFixed(1)}
            x2={width - padRight}
            y2={g.y.toFixed(1)}
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="4 4"
          />
          <text
            x={padLeft - 8}
            y={(g.y + 4).toFixed(1)}
            textAnchor="end"
            fill="#9ca3af"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {g.val}
          </text>
        </g>
      ))}

      {points.length > 1 && <path d={areaPath} fill="url(#priceAreaGrad)" />}
      {points.length > 1 && (
        <path
          d={linePath}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {points.map((p, idx) => {
        const showValueLabel =
          !isMonthly || idx % 2 === 0 || idx === points.length - 1;
        const yOffset = idx % 2 === 0 ? -12 : 17;
        return (
          <g key={`ppt-${p.label}-${idx}`}>
            <circle
              cx={p.x.toFixed(1)}
              cy={p.y.toFixed(1)}
              r={isMonthly ? 4.5 : 6}
              fill="#0f1014"
              stroke="#ff5e1a"
              strokeWidth={isMonthly ? 2.5 : 3}
            />
            {showValueLabel && (
              <text
                x={p.x.toFixed(1)}
                y={(p.y + (isMonthly ? yOffset : -12)).toFixed(1)}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={isMonthly ? 9.5 : 11}
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {p.priceMillion}
              </text>
            )}
            <text
              x={p.x.toFixed(1)}
              y={height - 10}
              textAnchor="middle"
              fill="#9ca3af"
              fontSize={isMonthly ? 9.5 : 11}
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function SalesChartSVG({
  pointsData,
  isMonthly = false,
}: {
  pointsData: SalesPoint[];
  isMonthly?: boolean;
}) {
  if (!Array.isArray(pointsData) || pointsData.length === 0) {
    return (
      <p className="text-xs text-gray-500 text-center py-8">
        Chưa có dữ liệu doanh số.
      </p>
    );
  }

  const data = isMonthly
    ? pointsData.map((d) => ({ ...d, label: d.label || '' }))
    : [...pointsData]
        .sort((a, b) => (a.year || 0) - (b.year || 0))
        .map((d) => ({ ...d, label: String(d.year || d.label || '') }));

  const width = 480;
  const height = 215;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 30;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const values = data.map((d) => Number(d.units) || 0);
  const minRaw = Math.min(...values);
  const maxRaw = Math.max(...values);
  const spread = maxRaw - minRaw;
  const padStep = Math.max(isMonthly ? 50 : 500, spread * 0.35);
  const minVal = Math.max(0, Math.floor((minRaw - padStep) / 100) * 100);
  const maxVal = Math.ceil((maxRaw + padStep) / 100) * 100;
  const range = Math.max(100, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (data.length - 1)) * chartW;
    const y = padTop + chartH - ((Number(d.units) - minVal) / range) * chartH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + chartH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const gridLevels = [0, 0.5, 1].map((ratio) => ({
    val: Math.round(minVal + range * ratio),
    y: padTop + chartH - ratio * chartH,
  }));

  const formatShort = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto overflow-visible select-none"
    >
      <defs>
        <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff5e1a" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#ff5e1a" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {gridLevels.map((g, idx) => (
        <g key={`sgrid-${g.val}-${idx}`}>
          <line
            x1={padLeft}
            y1={g.y.toFixed(1)}
            x2={width - padRight}
            y2={g.y.toFixed(1)}
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="4 4"
          />
          <text
            x={padLeft - 8}
            y={(g.y + 4).toFixed(1)}
            textAnchor="end"
            fill="#9ca3af"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {formatShort(g.val)}
          </text>
        </g>
      ))}

      {points.length > 1 && <path d={areaPath} fill="url(#salesAreaGrad)" />}
      {points.length > 1 && (
        <path
          d={linePath}
          fill="none"
          stroke="#ff5e1a"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {points.map((p, idx) => {
        const showValueLabel =
          !isMonthly || idx % 2 === 0 || idx === points.length - 1;
        const yOffset = idx % 2 === 0 ? -12 : 17;
        return (
          <g key={`spt-${p.label}-${idx}`}>
            <circle
              cx={p.x.toFixed(1)}
              cy={p.y.toFixed(1)}
              r={isMonthly ? 4.5 : 6}
              fill="#0f1014"
              stroke="#22d3ee"
              strokeWidth={isMonthly ? 2.5 : 3}
            />
            {showValueLabel && (
              <text
                x={p.x.toFixed(1)}
                y={(p.y + (isMonthly ? yOffset : -12)).toFixed(1)}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={isMonthly ? 9.5 : 11}
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatShort(p.units)}
              </text>
            )}
            <text
              x={p.x.toFixed(1)}
              y={height - 10}
              textAnchor="middle"
              fill="#9ca3af"
              fontSize={isMonthly ? 9.5 : 11}
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
