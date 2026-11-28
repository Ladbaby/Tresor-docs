import React, {useCallback, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useBaseUrl from '@docusaurus/useBaseUrl';

import FlowGraph from '../components/home/FlowGraph';
import {Mark} from '../components/marks';
import styles from '../components/home/styles.module.css';
import {
  IconArrowRight,
  IconBolt,
  IconChart,
  IconClock,
  IconFeather,
  IconFile,
  IconGithub,
  IconGlobe,
  IconKey,
  IconLayers,
  IconPlug,
  IconRefresh,
  IconRoute,
  IconSearch,
  IconShield,
  IconSpark,
  IconSwap,
  IconTag,
  IconTerminal,
} from '../components/home/Icons';

const DOCS = '/Tresor-docs/docs';
const REPO = 'https://github.com/Ladbaby/Tresor';

/* ------------------------------------------------------------------ */
/* Data                                                               */
/* ------------------------------------------------------------------ */

const PILLS = [
  {icon: <IconFeather size={13} />, label: 'Single Go binary'},
  {icon: <IconShield size={13} />, label: 'Zero CGO'},
  {icon: <IconGlobe size={13} />, label: 'Embedded web UI'},
  {icon: <IconFile size={13} />, label: 'One YAML config'},
  {icon: <IconPlug size={13} />, label: 'Hot-reload plugins'},
];

const STATS = [
  {icon: <IconBolt size={16} />, value: '1 click', label: 'to switch the model behind every app'},
  {icon: <IconLayers size={16} />, value: '4 + 1', label: 'API formats translated on the fly'},
  {icon: <IconRefresh size={16} />, value: '13', label: 'providers in the built-in catalog'},
  {icon: <IconClock size={16} />, value: '0', label: 'app config edits when you switch'},
];

const FEATURES = [
  {
    icon: <IconSwap size={20} />,
    title: 'Hot-switch models',
    body: 'Map one model name to any backend and switch it live from the web UI. Your app keeps asking for claude-sonnet — Tresor sends it wherever you point.',
  },
  {
    icon: <IconSpark size={20} />,
    title: 'Auto-translation',
    body: 'OpenAI Chat, OpenAI Responses, Anthropic Messages, and Gemini. Tresor detects the format mismatch and inserts the right converter — no rule needed.',
  },
  {
    icon: <IconTag size={20} />,
    title: 'Model aliasing',
    body: 'Exact and regex aliases, plus groups in load-balance or fallback mode. A group picks one option per conversation.',
  },
  {
    icon: <IconRoute size={20} />,
    title: 'Per-path routing',
    body: 'Send /v1/messages and /v1/chat/completions to different backends. Route by API surface, not just by model name.',
  },
  {
    icon: <IconChart size={20} />,
    title: 'Usage dashboard',
    body: 'Token counts, cache hit rate, decode speed, and top models, providers, and clients over any date range — from logged traffic.',
  },
  {
    icon: <IconSearch size={20} />,
    title: 'Traffic inspection',
    body: 'Off by default. Flip it on and open any log entry to see the raw request your app sent and the raw response the provider returned.',
  },
  {
    icon: <IconPlug size={20} />,
    title: 'Plugin pipeline',
    body: 'Chain your own transformers over requests, responses, headers, and streaming events. Hot-reload without restarting the daemon.',
  },
  {
    icon: <IconKey size={20} />,
    title: 'Proxy authentication',
    body: 'Require clients to authenticate with Authorization: Bearer or x-api-key, including Anthropic-format clients like the Claude Office add-in.',
  },
  {
    icon: <IconShield size={20} />,
    title: 'Retry on empty response',
    body: 'When a provider returns 200 with no content — thinking-only turns, empty completions — retry up to three times with backoff. Invisible to the client.',
  },
];

const STEPS = [
  {title: 'Auth check', body: 'Validate the proxy key, if one is configured.'},
  {title: 'Extract model', body: 'Read the requested model name out of the body.'},
  {title: 'Resolve alias', body: 'Exact match, then regex. Group aliases pick an option per conversation.'},
  {title: 'Direct routing', body: 'No alias? Fall back to whichever provider claims the model.'},
  {title: 'Match rules', body: 'Collect every matching pipeline; rule transforms concatenate.'},
  {title: 'Auto-translate', body: 'Insert a format converter when client and provider disagree.'},
  {title: 'Transform & forward', body: 'Run request transformers, then ship it upstream.'},
  {title: 'Transform response', body: 'Run response transformers, then hand it back unchanged in shape.'},
  {title: 'Record', body: 'Log the call and fold token usage into the dashboard.'},
];

/**
 * The full built-in provider catalog, mirroring Tresor-providers/index.json.
 * `mark` is the icon-CDN slug from the catalog's own `icon` field (the "-color"
 * suffix is dropped because Mark probes both variants). An empty mark means the
 * catalog ships a placeholder, so the chip renders text only.
 * `doc` links to a docs page when one exists.
 */
type ProviderEntry = {label: string; mark: string; doc?: string};

type ProviderGroup = {label: string; items: ProviderEntry[]};

const PROVIDER_GROUPS: ProviderGroup[] = [
  {
    label: 'Official vendor APIs',
    items: [
      {label: 'Alibaba Qwen', mark: 'qwen', doc: 'alibaba'},
      {label: 'Anthropic Claude API', mark: 'claude', doc: 'anthropic'},
      {label: 'Baidu Qianfan', mark: 'baiducloud'},
      {label: 'DeepSeek', mark: 'deepseek', doc: 'deepseek'},
      {label: 'Google Gemini API', mark: 'gemini', doc: 'google'},
      {label: 'Huawei Cloud MaaS', mark: 'huaweicloud'},
      {label: 'LongCat', mark: 'longcat'},
      {label: 'MiniMax', mark: 'minimax', doc: 'minimax'},
      {label: 'Mistral', mark: 'mistral'},
      {label: 'Moonshot Kimi', mark: 'kimi', doc: 'moonshot'},
      {label: 'OpenAI ChatGPT API', mark: 'openai', doc: 'openai'},
      {label: 'OpenAI ChatGPT subscription', mark: 'openai', doc: 'openai'},
      {label: 'StepFun', mark: 'stepfun'},
      {label: 'Tencent TokenHub', mark: 'tencentcloud', doc: 'tencent'},
      {label: 'Volcengine Ark', mark: 'volcengine'},
      {label: 'xAI Grok API', mark: 'grok', doc: 'xai'},
      {label: 'xAI Grok subscription', mark: 'grok', doc: 'xai'},
      // The catalog's own slug is `xiaomimimo`, but that mark is a wordmark
      // and is unreadable at chip size. simple-icons has the Mi glyph instead.
      {label: 'Xiaomi MiMo', mark: 'xiaomi', doc: 'xiaomi'},
      {label: 'Z.ai GLM', mark: 'zai', doc: 'zai'},
    ],
  },
  {
    label: 'Gateways, relays, and compatible endpoints',
    items: [
      {label: '302.AI', mark: 'ai302'},
      {label: 'AiHubMix', mark: 'aihubmix'},
      {label: 'Amazon Bedrock', mark: 'bedrock'},
      {label: 'Amazon Bedrock (Mantle)', mark: 'bedrock'},
      {label: 'CherryIN', mark: 'cherrystudio'},
      {label: 'ClinePass', mark: 'cline'},
      {label: 'Command Code', mark: 'commandcode'},
      {label: 'Fireworks', mark: 'fireworks'},
      {label: 'Groq', mark: 'groq'},
      {label: 'Kilo Gateway', mark: 'kilocode'},
      {label: 'ModelScope', mark: 'modelscope'},
      {label: 'Nous Portal', mark: 'nousresearch'},
      {label: 'NVIDIA NIM', mark: 'nvidia', doc: 'nvidia'},
      {label: 'Ollama Cloud', mark: 'ollama'},
      {label: 'OpenAI-compatible endpoint', mark: 'openai'},
      {label: 'OpenCode Go', mark: 'opencode', doc: 'opencode'},
      {label: 'OpenCode Zen', mark: 'opencode', doc: 'opencode'},
      {label: 'OpenRouter', mark: 'openrouter'},
      {label: 'PipeLLM', mark: ''},
      {label: 'SiliconFlow', mark: 'siliconcloud'},
      {label: 'Together AI', mark: 'together'},
      {label: 'yylx', mark: ''},
    ],
  },
  {
    label: 'Self-hosted runtimes',
    items: [
      {label: 'LM Studio', mark: 'lmstudio'},
      {label: 'MLX-Serve', mark: ''},
      {label: 'Ollama', mark: 'ollama'},
      {label: 'oMLX', mark: ''},
    ],
  },
];

const PROVIDER_COUNT = PROVIDER_GROUPS.reduce((n, g) => n + g.items.length, 0);

type AppEntry = {label: string; doc: string; mark: string};

const APPS: AppEntry[] = [
  {label: 'Claude Code', doc: 'claude-code', mark: 'claudecode'},
  {label: 'Claude Desktop', doc: 'claude-desktop', mark: 'claude'},
  {label: 'Claude for M365', doc: 'claude-office', mark: 'claude'},
  {label: 'Codex', doc: 'codex', mark: 'codex'},
  {label: 'OpenCode', doc: 'opencode', mark: 'opencode'},
  {label: 'OpenClaw', doc: 'openclaw', mark: 'openclaw'},
  {label: 'WorkBuddy', doc: 'workbuddy', mark: 'workbuddy'},
];

const CONFIG_SNIPPET = `aliases:
  - model: claude-sonnet
    group:
      mode: manual
      active: llamacpp
      options:
        - downstream: llamacpp
          model: qwen3.6:27b
        - downstream: anthropic
          model: claude-sonnet-5
        - downstream: deepseek
          model: deepseek-chat`;

const CURL_SNIPPET = `curl http://127.0.0.1:11510/v1/chat/completions \\
  -H 'Authorization: Bearer sk-tresor' \\
  -H 'Content-Type: application/json' \\
  -d '{"model":"claude-sonnet","messages":[...]}'`;

/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */

function CopyButton({text, label}: {text: string; label: string}) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(() => {
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(done);
    } else {
      done();
    }
  }, [text]);

  return (
    <button type="button" className={styles.copyBtn} onClick={copy} data-copied={copied}>
      {copied ? 'Copied' : label}
    </button>
  );
}

function SectionHead({
  eyebrow,
  icon,
  title,
  sub,
}: {
  eyebrow: string;
  icon: React.ReactNode;
  title: string;
  sub?: string;
}) {
  return (
    <div className={styles.sectionHead}>
      <span className={styles.eyebrow}>
        {icon}
        {eyebrow}
      </span>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {sub ? <p className={styles.sectionSub}>{sub}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

function HomePage() {
  const {siteConfig} = useDocusaurusContext();
  const logoUrl = useBaseUrl('/img/logo.png');
  const screenshotUrl = useBaseUrl('/img/screenshot.png');

  return (
    <Layout title="LLM gateway" description={siteConfig.tagline as string}>
      <div className={styles.page}>
        {/* ------------------------------------------------ hero */}
        <section className={styles.hero}>
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.shell}>
            <div className={styles.heroInner}>
              <div className={styles.logoRing}>
                <img className={styles.logo} src={logoUrl} alt="Tresor" width={78} height={78} />
              </div>

              <h1 className={styles.heroTitle}>
                Switch LLM providers <span>with one click</span>
              </h1>

              <p className={styles.heroSub}>
                Tresor is a single Go binary that sits between your apps and every LLM provider.
                It intercepts the call, resolves the model, translates the wire format, and forwards
                it — so switching backends never means reconfiguring a client.
              </p>

              <div className={styles.heroActions}>
                <Link className={`${styles.btn} ${styles.btnPrimary}`} href={`${DOCS}/user/getting-started/installation`}>
                  Get started
                  <IconArrowRight size={16} />
                </Link>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href={REPO}>
                  <IconGithub size={16} />
                  Star on GitHub
                </Link>
              </div>

              <div className={styles.pills}>
                {PILLS.map((p) => (
                  <span className={styles.pill} key={p.label}>
                    {p.icon}
                    {p.label}
                  </span>
                ))}
              </div>
            </div>

            <div className={styles.graphWrap}>
              <FlowGraph />
            </div>

            <div className={styles.stats}>
              {STATS.map((s) => (
                <div className={styles.stat} key={s.value + s.label}>
                  <span className={styles.statIcon}>{s.icon}</span>
                  <div className={styles.statValue}>{s.value}</div>
                  <div className={styles.statLabel}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ features */}
        <section className={styles.section}>
          <div className={styles.shell}>
            <SectionHead
              eyebrow="Capabilities"
              icon={<IconBolt size={13} />}
              title="Everything the gateway does"
              sub="Routing, translation, aliasing, observability, and extension — all in one process with no external dependencies."
            />
            <div className={styles.features}>
              {FEATURES.map((f) => (
                <div className={styles.card} key={f.title}>
                  <span className={styles.cardIcon}>{f.icon}</span>
                  <div className={styles.cardTitle}>{f.title}</div>
                  <p className={styles.cardBody}>{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ pipeline */}
        <section className={styles.section}>
          <div className={styles.shell}>
            <SectionHead
              eyebrow="Request lifecycle"
              icon={<IconRoute size={13} />}
              title="What happens to a single request"
              sub="Nine deterministic stages, executed on every call that reaches the gateway."
            />

            <div className={styles.split}>
              <div className={styles.panel}>
                <h3 className={styles.panelTitle}>
                  <IconRoute size={16} />
                  Pipeline
                </h3>
                <p className={styles.panelSub}>
                  Order matters: routing always resolves before transformers run, and rules never
                  override the provider.
                </p>
                <ol className={styles.steps}>
                  {STEPS.map((s, i) => (
                    <li className={styles.step} key={s.title}>
                      <span className={styles.stepNum}>{i + 1}</span>
                      <span className={styles.stepBody}>
                        <strong>{s.title}</strong>
                        <span>{s.body}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className={styles.panel}>
                <h3 className={styles.panelTitle}>
                  <IconTerminal size={16} />
                  Drop-in endpoint
                </h3>
                <p className={styles.panelSub}>
                  Point any client at the gateway and keep using the model names it already knows.
                </p>
                <pre className={styles.code}>
                  <span className={styles.c}>{'# your app keeps its existing config'}</span>
                  {'\n'}
                  <span className={styles.k}>base_url</span>
                  {': '}
                  <span className={styles.s}>http://127.0.0.1:11510</span>
                  {'\n'}
                  <span className={styles.c}>{'# Tresor resolves the rest'}</span>
                </pre>
                <pre className={styles.code} style={{marginTop: '12px'}}>
                  <span className={styles.p}>curl</span>
                  {' http://127.0.0.1:11510/v1/chat/completions \\\n  -H '}
                  <span className={styles.s}>'Authorization: Bearer sk-tresor'</span>
                  {' \\\n  -H '}
                  <span className={styles.s}>'Content-Type: application/json'</span>
                  {' \\\n  -d '}
                  <span className={styles.s}>{'\'{"model":"claude-sonnet",...}\''}</span>
                </pre>
                <div className={styles.copyRow}>
                  <CopyButton
                    text="curl -fsSL https://raw.githubusercontent.com/Ladbaby/Tresor/main/setup.sh | bash"
                    label="Copy install command"
                  />
                  <CopyButton text={CURL_SNIPPET} label="Copy curl" />
                </div>

                <h3 className={styles.panelTitle} style={{marginTop: '26px'}}>
                  <IconTag size={16} />
                  Aliases in one file
                </h3>
                <p className={styles.panelSub}>
                  One YAML file holds providers, aliases, and rules. Edits made in the web UI are
                  written straight back to it.
                </p>
                <pre className={styles.code}>{CONFIG_SNIPPET}</pre>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ coverage */}
        <section className={styles.section}>
          <div className={styles.shell}>
            <SectionHead
              eyebrow="Coverage"
              icon={<IconGlobe size={13} />}
              title={`${PROVIDER_COUNT} providers and apps, already wired up`}
              sub="The built-in catalog configures endpoints, formats, per-format paths, and required plugins for you. Fetch it from the web UI or with the CLI."
            />
            <div className={styles.panel} style={{marginBottom: '20px'}}>
              <h3 className={styles.panelTitle}>
                <IconLayers size={16} />
                Provider catalog
                <span className={styles.countBadge}>{PROVIDER_COUNT} entries</span>
              </h3>
              <p className={styles.panelSub}>
                Install any entry with one click in the web UI, or{' '}
                <code>tresor provider install &lt;id&gt;</code> from the CLI.
              </p>
              {PROVIDER_GROUPS.map((group) => (
                <div className={styles.chipGroup} key={group.label}>
                  <div className={styles.chipGroupLabel}>
                    {group.label}
                    <span className={styles.chipGroupCount}>{group.items.length}</span>
                  </div>
                  <div className={styles.chips}>
                    {group.items.map((p) => {
                      const content = (
                        <>
                          {p.mark ? (
                            <Mark name={p.mark} size={14} className={styles.chipMark} />
                          ) : null}
                          {p.label}
                        </>
                      );
                      return p.doc ? (
                        <Link
                          className={styles.chip}
                          key={p.label}
                          href={`${DOCS}/user/providers/${p.doc}`}>
                          {content}
                        </Link>
                      ) : (
                        <span className={styles.chip} key={p.label}>
                          {content}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.split}>
              <div className={styles.panel}>
                <h3 className={styles.panelTitle}>
                  <IconPlug size={16} />
                  LLM apps
                </h3>
                <p className={styles.panelSub}>
                  Keep the client experience, swap the model underneath.
                </p>
                <div className={styles.chips}>
                  {APPS.map((a) => (
                    <Link className={styles.chip} key={a.label} href={`${DOCS}/user/llm-apps/${a.doc}`}>
                      <Mark name={a.mark} size={14} className={styles.chipMark} />
                      {a.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className={styles.panel}>
                <h3 className={styles.panelTitle}>
                  <IconTerminal size={16} />
                  Two faces, one binary
                </h3>
                <p className={styles.panelSub}>
                  A daemon you point apps at, and a CLI for everything the dashboard does.
                </p>
                <div className={styles.chips}>
                  <Link className={styles.chip} href={`${DOCS}/user/cli-reference`}>
                    CLI reference
                  </Link>
                  <Link className={styles.chip} href={`${DOCS}/user/web-ui`}>
                    Web UI tour
                  </Link>
                  <Link className={styles.chip} href={`${DOCS}/user/getting-started/configuration`}>
                    Configuration
                  </Link>
                  <Link className={styles.chip} href={`${DOCS}/dev/plugin-system`}>
                    Write a plugin
                  </Link>
                  <Link className={styles.chip} href={`${DOCS}/dev/architecture`}>
                    Architecture
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ showcase */}
        <section className={styles.section}>
          <div className={styles.shell}>
            <SectionHead
              eyebrow="Web UI"
              icon={<IconGlobe size={13} />}
              title="A dashboard that ships inside the binary"
              sub="Usage stats, providers, aliases, rules, request logs, and settings — embedded at compile time, so there is no separate frontend to deploy."
            />
            <div className={styles.showcase}>
              <div className={styles.showcaseBar}>
                <span className={styles.showcaseDot} />
                <span className={styles.showcaseDot} />
                <span className={styles.showcaseDot} />
                <span className={styles.showcaseUrl}>http://127.0.0.1:11510</span>
              </div>
              <img
                className={styles.showcaseImg}
                src={screenshotUrl}
                alt="Tresor web UI showing model alias groups and their active options"
                loading="lazy"
              />
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ cta */}
        <section className={styles.section} style={{paddingTop: 0}}>
          <div className={styles.shell}>
            <div className={styles.cta}>
              <h2 className={styles.ctaTitle}>One binary. One config. Every provider.</h2>
              <p className={styles.ctaSub}>
                Install it, start the daemon, point your apps at <code>127.0.0.1:11510</code>.
                From then on, switching a model is a click in the browser.
              </p>
              <div className={styles.ctaActions}>
                <Link
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  href={`${DOCS}/user/getting-started/installation`}>
                  Read the installation guide
                  <IconArrowRight size={16} />
                </Link>
                <Link className={`${styles.btn} ${styles.btnGhost}`} href={`${DOCS}/dev/architecture`}>
                  <IconFile size={16} />
                  Developer guide
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}

export default function Home() {
  return <HomePage />;
}
