<script lang="ts">
  import type { InterviewScore } from "$shared/interview";
  import { cn } from "$lib/utils";

  const {
    scores,
    class: className,
    label = "能力雷达图",
    showLabels = true,
    centerScore = undefined,
  }: {
    scores: InterviewScore;
    class?: string;
    label?: string;
    showLabels?: boolean;
    centerScore?: string;
  } = $props();

  const dimensions = [
    { key: "logic", label: "逻辑" },
    { key: "expression", label: "表达" },
    { key: "roleMatch", label: "岗位匹配" },
    { key: "star", label: "STAR" },
  ] as const;

  const rings = [0.25, 0.5, 0.75, 1];

  const centerX = $derived(showLabels ? 175 : 120);
  const centerY = $derived(showLabels ? 120 : 120);
  const radius = $derived(showLabels ? 78 : 100);
  const viewBox = $derived(showLabels ? "0 0 350 240" : "0 0 240 240");
  const centerFontSize = $derived(showLabels ? 30 : 38);

  function pointAt(
    index: number,
    value: number,
    scale = 1,
  ): { x: number; y: number } {
    const angle = ((-90 + index * 90) * Math.PI) / 180;
    const clamped = Math.min(100, Math.max(0, value));
    const distance = (clamped / 100) * radius * scale;

    return {
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
    };
  }

  const axes = $derived(dimensions.map((_, index) => pointAt(index, 100)));

  const scorePoints = $derived(
    dimensions
      .map((dimension, index) => {
        const point = pointAt(index, scores[dimension.key]);

        return `${point.x},${point.y}`;
      })
      .join(" "),
  );

  const vertices = $derived(
    dimensions.map((dimension, index) => ({
      key: dimension.key,
      ...pointAt(index, scores[dimension.key]),
    })),
  );

  const labelPositions = $derived(
    showLabels
      ? [
          { x: centerX, y: 18, anchor: "middle" },
          { x: centerX + 126, y: centerY + 5, anchor: "middle" },
          { x: centerX, y: 232, anchor: "middle" },
          { x: centerX - 126, y: centerY + 5, anchor: "middle" },
        ]
      : [],
  );
</script>

<svg {viewBox} role="img" aria-label={label} class={cn("h-auto", className)}>
  {#each axes as axis, index (index)}
    <line
      x1={centerX}
      y1={centerY}
      x2={axis.x}
      y2={axis.y}
      stroke="var(--border)"
      stroke-width="1"
      stroke-dasharray="3 3"
    />
  {/each}

  <polygon
    points={scorePoints}
    fill="var(--foreground)"
    fill-opacity="0.3"
    stroke="none"
  />

  {#if centerScore !== undefined}
    <text
      x={centerX}
      y={centerY}
      text-anchor="middle"
      dominant-baseline="central"
      font-size={centerFontSize}
      font-weight="600"
      fill="var(--foreground)"
      class="font-mono"
    >
      {centerScore}
    </text>
  {/if}

  {#each dimensions as dimension, index (dimension.key)}
    {@const position = labelPositions[index]}
    {#if showLabels && position !== undefined}
      <text
        x={position.x}
        y={position.y}
        text-anchor={position.anchor}
        font-size="14"
        font-weight="500"
        fill="var(--muted-foreground)"
      >
        {dimension.label}{" "}
        <tspan class="font-mono">
          {scores[dimension.key].toFixed(0)}'
        </tspan>
      </text>
    {/if}
  {/each}
</svg>
