import React, {useMemo, useState} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {Mark} from '../marks';
import styles from './styles.module.css';

/* ------------------------------------------------------------------ */
/* Data                                                               */
/* ------------------------------------------------------------------ */

type ClientDef = {id: string; label: string};

type ProviderDef = {id: string; label: string; mark: string};

type ModelDef = {id: string; label: string; provider: string};

/** [client id, provider id, model id, requests in the last 24h] */
type FlowDef = [string, string, string, number];

const CLIENTS: ClientDef[] = [
  {id: 'claudecode', label: 'Claude Code'},
  {id: 'codex', label: 'Codex'},
  {id: 'opencode', label: 'OpenCode'},
  {id: 'openclaw', label: 'OpenClaw'},
  {id: 'workbuddy', label: 'WorkBuddy'},
];

/**
 * `mark` is the icon-CDN slug. An empty string means no icon exists upstream
 * (llama.cpp), so the node draws an initial badge instead of issuing requests
 * that are guaranteed to 404.
 */
const PROVIDERS: ProviderDef[] = [
  {id: 'anthropic', label: 'Anthropic', mark: 'claude'},
  {id: 'openai', label: 'OpenAI', mark: 'openai'},
  {id: 'deepseek', label: 'DeepSeek', mark: 'deepseek'},
  {id: 'llamacpp', label: 'llama.cpp', mark: ''},
];

const MODELS: ModelDef[] = [
  {id: 'claude-sonnet', label: 'claude-sonnet-5', provider: 'anthropic'},
  {id: 'claude-opus', label: 'claude-opus-4', provider: 'anthropic'},
  {id: 'gpt-4o', label: 'gpt-4o', provider: 'openai'},
  {id: 'deepseek-chat', label: 'deepseek-chat', provider: 'deepseek'},
  {id: 'qwen', label: 'qwen3.6:27b', provider: 'llamacpp'},
  {id: 'gemma', label: 'gemma4:e4b', provider: 'llamacpp'},
];

const FLOWS: FlowDef[] = [
  ['claudecode', 'anthropic', 'claude-sonnet', 6200],
  ['claudecode', 'anthropic', 'claude-opus', 2400],
  ['claudecode', 'deepseek', 'deepseek-chat', 4200],
  ['codex', 'openai', 'gpt-4o', 5100],
  ['codex', 'llamacpp', 'qwen', 2200],
  ['codex', 'deepseek', 'deepseek-chat', 1100],
  ['opencode', 'openai', 'gpt-4o', 1800],
  ['opencode', 'llamacpp', 'gemma', 1300],
  ['openclaw', 'deepseek', 'deepseek-chat', 1200],
  ['openclaw', 'anthropic', 'claude-sonnet', 700],
  ['workbuddy', 'openai', 'gpt-4o', 640],
];

/* ------------------------------------------------------------------ */
/* Geometry                                                           */
/* ------------------------------------------------------------------ */

const W = 1240;
const H = 600;
const CY = 286;
const PPU = 0.0118; // pixels per request — shared by every column

const X = {
  clientLabel: 112,
  clientMark: 120,
  clientBar: 158,
  clientOut: 166,
  hubBar: 560,
  hubIn: 556,
  hubOut: 565,
  providerIn: 846,
  providerChip: 856,
  providerOut: 890,
  modelBar: 1044,
  modelMark: 1056,
  modelLabel: 1080,
};

const GAP = {client: 30, provider: 34, model: 22, hubBand: 7, band: 4};

const MARK = 18;
const CHIP = {w: 28, h: 25};

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

type Band = {y: number; h: number};

type Layout = {bands: Band[]; height: number};

/**
 * Distributes values vertically, each getting a band proportional to its
 * value plus a fixed slot gap. Bands are centred inside their slot so the
 * ribbons read as ribbons instead of solid blocks.
 */
function layout(values: number[], top: number, gap: number): Layout {
  let cursor = top;
  const bands: Band[] = values.map((v) => {
    const h = v * PPU;
    const band = {y: cursor + gap / 2, h};
    cursor += h + gap;
    return band;
  });
  const height = cursor - top - (values.length ? gap : 0);
  return {bands, height};
}

function ribbon(x0: number, y0: number, h0: number, x1: number, y1: number, h1: number): string {
  const mx = (x0 + x1) / 2;
  return [
    `M${x0},${y0}`,
    `C${mx},${y0} ${mx},${y1} ${x1},${y1}`,
    `L${x1},${y1 + h1}`,
    `C${mx},${y1 + h1} ${mx},${y0 + h0} ${x0},${y0 + h0}`,
    'Z',
  ].join(' ');
}

function fmt(v: number): string {
  if (v >= 1000) {
    const k = v / 1000;
    return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}K`;
  }
  return String(v);
}

function sumFlows(predicate: (f: FlowDef) => boolean): number {
  return FLOWS.filter(predicate).reduce((s, f) => s + f[3], 0);
}

/**
 * A CDN-resolved brand mark, positioned in viewBox units so it scales with the
 * graph. foreignObject is needed because Mark renders HTML, not SVG children.
 *
 * An empty `name` means the catalog has a placeholder icon for this provider,
 * so we render initials instead. That path goes through Mark's fallback rather
 * than a bare span: Mark owns the sized, flex-centred box, and a bare inline
 * span would sit on a text baseline and ride low in the foreignObject.
 */
function MarkBox({
  name,
  label,
  x,
  y,
  size = MARK,
}: {
  name: string;
  label: string;
  x: number;
  y: number;
  size?: number;
}) {
  const initials = (
    <span className={styles.markFallback} style={{fontSize: Math.round(size * 0.52)}}>
      {label.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}
    </span>
  );

  return (
    <foreignObject x={x} y={y} width={size} height={size} className={styles.markBox}>
      <Mark name={name} size={size} fallback={initials} />
    </foreignObject>
  );
}

/* ------------------------------------------------------------------ */
/* Component                                                          */
/* ------------------------------------------------------------------ */

type Ribbon = {
  key: string;
  d: string;
  kind: 'client' | 'api';
  clientId: string;
  providerId: string;
  modelId: string;
};

export default function FlowGraph(): React.ReactElement {
  const logoUrl = useBaseUrl('/img/logo.png');
  const [hover, setHover] = useState<string | null>(null);

  const graph = useMemo(() => {
    const clientTotals = CLIENTS.map((c) => sumFlows((f) => f[0] === c.id));
    const providerTotals = PROVIDERS.map((p) => sumFlows((f) => f[1] === p.id));
    const modelTotals = MODELS.map((m) => sumFlows((f) => f[2] === m.id));
    const total = clientTotals.reduce((a, b) => a + b, 0);

    /* clients */
    const clientHeight = layout(clientTotals, 0, GAP.client).height;
    const clientLayout = layout(clientTotals, CY - clientHeight / 2, GAP.client);

    /* hub bundles */
    const inSpread = layout(clientTotals, 0, GAP.hubBand);
    const hubIn = layout(clientTotals, CY - inSpread.height / 2, GAP.hubBand);

    const outSpread = layout(providerTotals, 0, GAP.hubBand);
    const hubOut = layout(providerTotals, CY - outSpread.height / 2, GAP.hubBand);

    const hubBarTop = CY - Math.max(hubIn.height, hubOut.height) / 2 - 20;
    const hubBarHeight = Math.max(hubIn.height, hubOut.height) + 40;

    /* providers */
    const providerHeight = layout(providerTotals, 0, GAP.provider).height;
    const providerLayout = layout(providerTotals, CY - providerHeight / 2, GAP.provider);

    /* models */
    const modelHeight = layout(modelTotals, 0, GAP.model).height;
    const modelLayout = layout(modelTotals, CY - modelHeight / 2, GAP.model);

    const providers = PROVIDERS.map((p, i) => {
      const band = providerLayout.bands[i];
      const modelValues = MODELS.filter((m) => m.provider === p.id).map(
        (m) => modelTotals[MODELS.indexOf(m)],
      );
      const spread = layout(modelValues, 0, GAP.band);
      const out = layout(modelValues, band.y + band.h / 2 - spread.height / 2, GAP.band);
      return {def: p, value: providerTotals[i], y: band.y, h: band.h, out: out.bands};
    });

    const clients = CLIENTS.map((c, i) => ({
      def: c,
      value: clientTotals[i],
      ...clientLayout.bands[i],
    }));

    const models = MODELS.map((m, i) => ({
      def: m,
      value: modelTotals[i],
      provider: PROVIDERS.find((p) => p.id === m.provider) as ProviderDef,
      ...modelLayout.bands[i],
    }));

    const ribbons: Ribbon[] = [];

    CLIENTS.forEach((c, i) => {
      const node = clients[i];
      const band = hubIn.bands[i];
      ribbons.push({
        key: `ch-${c.id}`,
        kind: 'client',
        clientId: c.id,
        providerId: '',
        modelId: '',
        d: ribbon(X.clientOut, node.y, node.h, X.hubIn, band.y, band.h),
      });
    });

    PROVIDERS.forEach((p, i) => {
      const node = providers[i];
      const band = hubOut.bands[i];
      ribbons.push({
        key: `hp-${p.id}`,
        kind: 'api',
        clientId: '',
        providerId: p.id,
        modelId: '',
        d: ribbon(X.hubOut, band.y, band.h, X.providerIn, node.y, node.h),
      });
    });

    let cursor = 0;
    providers.forEach((p) => {
      p.out.forEach((band, i) => {
        const m = models[cursor + i];
        ribbons.push({
          key: `pm-${m.def.id}`,
          kind: 'api',
          clientId: '',
          providerId: p.def.id,
          modelId: m.def.id,
          d: ribbon(X.providerOut, band.y, band.h, X.modelBar, m.y, m.h),
        });
      });
      cursor += p.out.length;
    });

    return {total, clients, providers, models, ribbons, hubBarTop, hubBarHeight};
  }, []);

  /* ---- hover relationships ---- */
  const related = useMemo(() => {
    if (!hover) return null;
    const [kind, id] = hover.split(':');
    const rows = FLOWS.filter((f) =>
      kind === 'client' ? f[0] === id : kind === 'provider' ? f[1] === id : f[2] === id,
    );
    return {
      clients: new Set(rows.map((r) => r[0])),
      providers: new Set(rows.map((r) => r[1])),
      models: new Set(rows.map((r) => r[2])),
    };
  }, [hover]);

  const dimNode = (kind: 'client' | 'provider' | 'model', id: string): boolean => {
    if (!related) return false;
    if (kind === 'client') return !related.clients.has(id);
    if (kind === 'provider') return !related.providers.has(id);
    return !related.models.has(id);
  };

  const ribbonClass = (r: Ribbon): string => {
    const cls = [styles.ribbonFill, r.kind === 'client' ? styles.ribbonClient : styles.ribbonApi];
    if (!related) return cls.join(' ');
    const hit = r.kind === 'client' ? related.clients.has(r.clientId) : related.providers.has(r.providerId);
    cls.push(hit ? styles.ribbonActive : styles.ribbonDim);
    return cls.join(' ');
  };

  const nodeClass = (kind: 'client' | 'provider' | 'model' | 'hub', id: string): string =>
    [styles.node, dimNode(kind as 'client', id) ? styles.nodeDim : ''].filter(Boolean).join(' ');

  const bind = (key: string) => ({
    onMouseEnter: () => setHover(key),
    onMouseLeave: () => setHover(null),
  });

  return (
    <div className={styles.graphCard}>
      <div className={styles.graphMeta}>
        <span className={styles.graphMetaLabel}>
          <span className={styles.graphDot} />
          Live routing &mdash; {fmt(graph.total)} requests in the last 24 hours
        </span>
        <span className={styles.graphHint}>
          <span className={styles.hintPointer}>hover a node to trace its route</span>
          <span className={styles.hintTouch}>swipe to explore &middot; tap a node to trace it</span>
        </span>
      </div>

      <div className={styles.graphScroll}>
        <svg
          className={styles.graphSvg}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby="tresor-flow-title tresor-flow-desc">
          <title id="tresor-flow-title">Tresor request routing</title>
          <desc id="tresor-flow-desc">
            Five client apps send requests through the Tresor gateway, which routes them to four
            providers and six models.
          </desc>

          <line x1={X.hubBar} x2={X.hubBar} y1={30} y2={H - 60} className={styles.guideLine} />

          {/* ribbons — static fills, so nothing repaints while idle */}
          <g>
            {graph.ribbons.map((r) => (
              <path key={r.key} d={r.d} className={ribbonClass(r)} />
            ))}
          </g>

          {/* clients */}
          <g>
            {graph.clients.map((n) => (
              <g key={n.def.id} className={nodeClass('client', n.def.id)} {...bind(`client:${n.def.id}`)}>
                <rect x={X.clientBar} y={n.y} width={6} height={n.h} rx={3} className={styles.clientBar} />
                <text x={X.clientLabel} y={n.y + n.h / 2 - 2} textAnchor="end" className={styles.clientName}>
                  {n.def.label}
                </text>
                <text x={X.clientLabel} y={n.y + n.h / 2 + 14} textAnchor="end" className={styles.nodeValue}>
                  {fmt(n.value)}
                </text>
                <MarkBox
                  name={n.def.id}
                  label={n.def.label}
                  x={X.clientMark}
                  y={n.y + n.h / 2 - MARK / 2}
                />
              </g>
            ))}
          </g>

          {/* hub */}
          <g className={styles.node} {...bind('hub')}>
            <rect
              x={X.hubBar - 3}
              y={graph.hubBarTop}
              width={6}
              height={graph.hubBarHeight}
              rx={3}
              className={styles.hubBar}
            />
            <circle cx={X.hubBar} cy={CY} r={42} className={styles.hubHalo} />
            <circle cx={X.hubBar} cy={CY} r={31} className={styles.hubRing} />
            <clipPath id="tresor-hub-clip">
              <circle cx={X.hubBar} cy={CY} r={29} />
            </clipPath>
            <image
              href={logoUrl}
              x={X.hubBar - 29}
              y={CY - 29}
              width={58}
              height={58}
              clipPath="url(#tresor-hub-clip)"
              preserveAspectRatio="xMidYMid slice"
            />
            <text x={X.hubBar} y={CY + 62} textAnchor="middle" className={styles.hubLabel}>
              Tresor
            </text>
            <text x={X.hubBar} y={CY + 80} textAnchor="middle" className={styles.nodeValue}>
              {fmt(graph.total)} routes
            </text>
          </g>

          {/* providers */}
          <g>
            {graph.providers.map((p) => (
              <g key={p.def.id} className={nodeClass('provider', p.def.id)} {...bind(`provider:${p.def.id}`)}>
                <text
                  x={X.providerIn - 14}
                  y={p.y + p.h / 2 + 4}
                  textAnchor="end"
                  className={styles.nodeValue}>
                  {fmt(p.value)}
                </text>
                <rect
                  x={X.providerChip}
                  y={p.y + p.h / 2 - CHIP.h / 2}
                  width={CHIP.w}
                  height={CHIP.h}
                  rx={7}
                  className={styles.providerChip}
                />
                <MarkBox
                  name={p.def.mark}
                  label={p.def.label}
                  x={X.providerChip + (CHIP.w - MARK) / 2}
                  y={p.y + p.h / 2 - MARK / 2}
                />
                <rect
                  x={X.providerIn - 3}
                  y={p.y}
                  width={6}
                  height={p.h}
                  rx={3}
                  className={styles.providerBar}
                />
              </g>
            ))}
          </g>

          {/* models */}
          <g>
            {graph.models.map((m) => (
              <g key={m.def.id} className={nodeClass('model', m.def.id)} {...bind(`model:${m.def.id}`)}>
                <rect x={X.modelBar - 3} y={m.y} width={6} height={m.h} rx={3} className={styles.modelBar} />
                <MarkBox
                  name={m.provider.mark}
                  label={m.provider.label}
                  x={X.modelMark}
                  y={m.y + m.h / 2 - MARK / 2}
                />
                <text x={X.modelLabel} y={m.y + m.h / 2 - 1} className={styles.modelName}>
                  {m.def.label}
                </text>
                <text x={X.modelLabel} y={m.y + m.h / 2 + 15} className={styles.nodeValue}>
                  {fmt(m.value)}
                </text>
              </g>
            ))}
          </g>

          {/* axis */}
          <g className={styles.axis}>
            <text x={X.clientBar} y={H - 20}>
              Clients
            </text>
            <text x={X.hubBar} y={H - 20}>
              Tresor gateway
            </text>
            <text x={X.providerIn} y={H - 20}>
              Providers
            </text>
            <text x={X.modelBar} y={H - 20}>
              Models
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
