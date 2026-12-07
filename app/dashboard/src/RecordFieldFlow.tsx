import { useId, useLayoutEffect, useRef, useState } from 'react';

export type FieldValues = Record<string, string | number | boolean>;
export type RecordFieldMapping = {
  title: string;
  source: FieldValues;
  target: FieldValues;
  rule: string;
  links: { source: string; target: string }[];
};
type Wire = { source: string; target: string; group: number; x1: number; y1: number; x2: number; y2: number };

export function RecordFieldFlow({ source, target, mappings }: {
  source: FieldValues;
  target: FieldValues;
  mappings: RecordFieldMapping[];
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [geometry, setGeometry] = useState<{ width: number; height: number; wires: Wire[] }>({ width: 0, height: 0, wires: [] });
  const markerId = `field-link-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const active = hovered ?? selected;

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const buttons = [...element.querySelectorAll<HTMLButtonElement>('[data-field]')];
      const fields = new Map(buttons.map(button => [`${button.dataset.side}:${button.dataset.field}`, button.getBoundingClientRect()]));
      const wires = mappings.flatMap((mapping, group) => mapping.links.flatMap(link => {
        const from = fields.get(`source:${link.source}`);
        const to = fields.get(`target:${link.target}`);
        return from && to ? [{ ...link, group, x1: from.right - rect.left + 2, y1: from.top - rect.top + from.height / 2,
          x2: to.left - rect.left - 2, y2: to.top - rect.top + to.height / 2 }] : [];
      }));
      setGeometry({ width: rect.width, height: rect.height, wires });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.querySelectorAll('[data-field]').forEach(field => observer.observe(field));
    return () => observer.disconnect();
  }, [mappings]);

  const showRule = (group: number) => setHovered(group);
  const pinRule = (group: number) => { setSelected(group); setHovered(null); };
  const panel = (side: 'source' | 'target', fields: FieldValues, title: string) => (
    <section className="guide-code-panel" aria-label={title}>
      <div className="guide-code-panel-heading"><span>{side === 'source' ? 'SOURCE' : 'OUTPUT'}</span><h3>{title}</h3></div>
      <div className="guide-code-body">
        <div className="guide-code-brace" aria-hidden="true">{'{'}</div>
        <ol className="guide-code-lines" role="list">
          {Object.entries(fields).map(([key, value], index, entries) => {
            const group = mappings.findIndex(mapping => key in mapping[side]);
            const added = side === 'target' && !mappings.some(mapping => mapping.links.some(link => link.target === key));
            return <li key={key}>
              <button type="button" className={`guide-code-line${active === group ? ' is-active' : ''}${added ? ' is-added' : ''}`}
                data-side={side} data-field={key} aria-label={`${title} · ${key}：${JSON.stringify(value)}；${mappings[group].title}${added ? '，由数据集归属补充' : ''}`}
                aria-pressed={selected === group} aria-describedby={`${markerId}-rule`}
                onMouseEnter={() => showRule(group)} onMouseLeave={() => setHovered(null)}
                onFocus={() => showRule(group)} onBlur={() => setHovered(null)} onClick={() => pinRule(group)}>
                <span className="guide-code-line-number" aria-hidden="true">{index + 1}</span>
                <code><span className="guide-code-key">{JSON.stringify(key)}</span>: <span className={`guide-code-value is-${typeof value}`}>{JSON.stringify(value)}</span>{index < entries.length - 1 ? ',' : ''}</code>
                {added && <span className="guide-code-added" aria-hidden="true">补充</span>}
              </button>
            </li>;
          })}
        </ol>
        <div className="guide-code-brace" aria-hidden="true">{'}'}</div>
      </div>
    </section>
  );

  return <div className="guide-code-desktop">
    <div className="guide-code-canvas" ref={canvas}>
      {panel('source', source, '归档运行索引')}
      {panel('target', target, '仪表盘公开指标')}
      {geometry.width > 0 && <svg className="guide-code-connections" viewBox={`0 0 ${geometry.width} ${geometry.height}`} aria-hidden="true">
        <defs>{[false, true].map(highlight => <marker key={String(highlight)} id={`${markerId}-${highlight ? 'active' : 'idle'}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1 L7 4 L1 7" fill="none" stroke={highlight ? '#315e89' : '#829db5'} strokeWidth="1.3" /></marker>)}</defs>
        {[...geometry.wires].sort((a, b) => Number(a.group === active) - Number(b.group === active)).map(wire => {
          const bend = (wire.x2 - wire.x1) * .5;
          const path = `M${wire.x1},${wire.y1} C${wire.x1 + bend},${wire.y1} ${wire.x2 - bend},${wire.y2} ${wire.x2},${wire.y2}`;
          return <g key={`${wire.source}-${wire.target}`} className={`guide-code-wire${wire.group === active ? ' is-active' : ''}`} data-source={wire.source} data-target={wire.target}>
            <path d={path} className="guide-code-wire-line" markerEnd={`url(#${markerId}-${wire.group === active ? 'active' : 'idle'})`} />
            <circle cx={wire.x1} cy={wire.y1} r={wire.group === active ? 3 : 2} />
            <path d={path} className="guide-code-wire-hit" onMouseEnter={() => showRule(wire.group)} onMouseLeave={() => setHovered(null)} onClick={() => pinRule(wire.group)} />
          </g>;
        })}
      </svg>}
    </div>
    <div className="guide-flow-rule-tabs" role="group" aria-label="查看字段转换规则">
      {mappings.map((mapping, index) => <button type="button" key={mapping.title} aria-pressed={selected === index} className={active === index ? 'is-active' : ''}
        onMouseEnter={() => showRule(index)} onMouseLeave={() => setHovered(null)} onFocus={() => showRule(index)} onBlur={() => setHovered(null)} onClick={() => pinRule(index)}>{mapping.title}</button>)}
    </div>
    <div className="guide-flow-explanation" id={`${markerId}-rule`} role="status">
      <strong>{mappings[active].title}</strong><p>{mappings[active].rule}</p>
    </div>
  </div>;
}
