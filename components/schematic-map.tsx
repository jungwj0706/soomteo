import { StatusGlyph } from "@/components/status-mark";
import type { StatusKind } from "@/lib/types";

function PinShape({ kind, x, y }: { kind: StatusKind; x: number; y: number }) {
  if (kind === "available") return <circle cx={x} cy={y} r="8" fill="#0f6e62" />;
  if (kind === "limited") return <rect x={x - 7} y={y - 7} width="14" height="14" rx="2" fill="white" stroke="#0f6e62" strokeWidth="1.6" />;
  if (kind === "needs_check") return <path d={`M${x} ${y - 9} L${x + 8} ${y + 7} H${x - 8} Z`} fill="#fbf4e4" stroke="#8a5a10" />;
  return (
    <g>
      <circle cx={x} cy={y} r="8" fill="#fbeceb" stroke="#9f3d3a" />
      <path d={`M${x - 3.5} ${y - 3.5} l7 7 M${x + 3.5} ${y - 3.5} l-7 7`} stroke="#9f3d3a" />
    </g>
  );
}

export type MapPin = {
  id: string;
  name: string;
  x: number;
  y: number;
  kind: StatusKind;
};

export type MapCell = {
  id: string;
  name: string;
  x: number;
  y: number;
  weight: number;
  covered: boolean;
};

export type MapCandidate = {
  id: string;
  name: string;
  x: number;
  y: number;
  selected: boolean;
  excluded: boolean;
};

type Props = {
  pins: MapPin[];
  cells?: MapCell[];
  candidates?: MapCandidate[];
  selectedId?: string | null;
  onSelectPin?: (id: string) => void;
  onSelectCell?: (id: string) => void;
  onSelectCandidate?: (id: string) => void;
};

const WIDTH = 640;
const HEIGHT = 430;

function px(x: number): number {
  return 48 + x * 92;
}

function py(y: number): number {
  return 28 + (4 - y) * 88;
}

export function SchematicMap({
  pins,
  cells = [],
  candidates = [],
  selectedId,
  onSelectPin,
  onSelectCell,
  onSelectCandidate,
}: Props) {
  const maxWeight = Math.max(...cells.map((cell) => cell.weight), 1);
  return (
    <div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full rounded-xl border border-line bg-[#eef3f1]">
        <text x="24" y="22" fill="#5c6b76" fontSize="12">
          서림동
        </text>
        <text x="250" y="22" fill="#5c6b76" fontSize="12">
          중앙동
        </text>
        <text x="470" y="22" fill="#5c6b76" fontSize="12">
          해안동
        </text>
        <line x1={px(2)} y1="32" x2={px(2)} y2="400" stroke="#d5deda" strokeDasharray="3 4" />
        <line x1={px(4)} y1="32" x2={px(4)} y2="400" stroke="#d5deda" strokeDasharray="3 4" />
        <rect x={px(4)} y="36" width={px(6) - px(4)} height="360" fill="#e4eef3" opacity="0.45" />
        {cells.map((cell) => {
          const tone = Math.round(210 - (cell.weight / maxWeight) * 120);
          return (
            <g key={cell.id} onClick={() => onSelectCell?.(cell.id)} className={onSelectCell ? "cursor-pointer" : undefined}>
              <rect
                x={px(cell.x) - 34}
                y={py(cell.y) - 30}
                width="68"
                height="60"
                rx="4"
                fill={`rgb(${tone + 18}, ${tone + 28}, ${tone + 24})`}
                stroke={cell.covered ? "#9dcec4" : "#c9842a"}
                strokeDasharray={cell.covered ? undefined : "4 3"}
              />
              <text x={px(cell.x)} y={py(cell.y) + 4} textAnchor="middle" fontSize="11" fill="#123047">
                {cell.weight}
              </text>
            </g>
          );
        })}
        {candidates.map((candidate) => (
          <g key={candidate.id} onClick={() => onSelectCandidate?.(candidate.id)} className="cursor-pointer">
            <circle
              cx={px(candidate.x)}
              cy={py(candidate.y)}
              r={candidate.selected ? 11 : 8}
              fill={candidate.excluded ? "transparent" : candidate.selected ? "#123047" : "white"}
              stroke={candidate.excluded ? "#9aa6af" : "#123047"}
              strokeWidth="1.4"
            />
            <text
              x={px(candidate.x)}
              y={py(candidate.y) + 3}
              textAnchor="middle"
              fontSize="10"
              fill={candidate.selected && !candidate.excluded ? "white" : "#123047"}
            >
              +
            </text>
          </g>
        ))}
        {pins.map((pin) => {
          const active = pin.id === selectedId;
          return (
            <g
              key={pin.id}
              role="button"
              tabIndex={0}
              className="cursor-pointer"
              onClick={() => onSelectPin?.(pin.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") onSelectPin?.(pin.id);
              }}
            >
              {active ? <circle cx={px(pin.x)} cy={py(pin.y)} r="16" fill="none" stroke="#123047" strokeWidth="1.5" /> : null}
              <PinShape kind={pin.kind} x={px(pin.x)} y={py(pin.y)} />
              <title>
                {pin.name}
              </title>
              {active ? (
                <text x={px(pin.x) + 14} y={py(pin.y) - 12} fontSize="12" fill="#123047">
                  {pin.name}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1">
          <StatusGlyph kind="available" /> 이용 가능
        </span>
        <span className="inline-flex items-center gap-1">
          <StatusGlyph kind="limited" /> 제한적
        </span>
        <span className="inline-flex items-center gap-1">
          <StatusGlyph kind="needs_check" /> 확인 필요
        </span>
        <span className="inline-flex items-center gap-1">
          <StatusGlyph kind="unavailable" /> 이용 불가
        </span>
        <span>근사 분석 지도</span>
      </div>
    </div>
  );
}
