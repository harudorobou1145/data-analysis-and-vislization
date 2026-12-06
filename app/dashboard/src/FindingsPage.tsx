import { useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Button, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { ArrowRight } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { Chart } from './Chart';
import { ChartLegend, PageSections } from './DetailCharts';
import { format, groupsFor } from './data';
import type { Data, Mode } from './data';
import { formalRows, summarizeComparison } from './findings-data';
import { commonCases, strategyInfo, summarize } from './topbench-data';
import type { TopData } from './topbench-data';
import { collaborativeConfigKeys, collaborativeConfigLabel, commonScenarioIds, summarizeScenarioOutcomes } from './collaborative-data';
import collaborative from '../../../data/processed/collaborative/mixed-models/results.json';
import video from '../../../data/processed/video-mme-v2/gpt-6.1-sol/results.json';

type Metric = 'score' | 'seconds' | 'total';
const conditions = ['A', 'B', 'C', 'D'] as const;
const palette = ['#1877F2', '#118D57', '#D47716', '#8E5CD9'];
const signed = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${format(rounded === 0 ? 0 : rounded)}`;
};
const href = (dataset: string, mode = 'depth') => `#${new URLSearchParams({ mode, dataset })}`;
const percent = (value: number | null) => value === null ? '—' : `${format(value * 100)}%`;
const sectionItems = [
  ['findings-summary', '主要发现'], ['findings-performance', '表现与资源'],
  ['findings-strategies', '提示与输入'], ['findings-collaboration', '协作与干扰'], ['findings-boundaries', '结论边界'],
] as const;
const performanceNotes: Record<string, string> = {
  subjective_60: '得分接近量表上限，细微差异需要结合模型裁判的天花板效应理解。',
  wildbench: '采用自定义裁判分数；只能解释本批真实对话难题，不能对应官方榜单名次。',
  hss: '准则满足仍有提升空间。DeepSeek 为后续补测，跨批次版本和调用方式也可能影响差异。',
  humanevalplus: '两套测试均通过才计成功。首轮通过率与追加修复结果分别统计。',
  alfworld: '同题成功率之外，还需查看动作与资源；不同模型使用的控制器和通道存在差异。',
};

function bars(labels: string[], series: { name: string; values: (number | null)[]; color?: string }[], unit = '', max?: number): EChartsOption {
  return {
    aria: { enabled: true },
    textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
    grid: { left: 55, right: 20, top: 28, bottom: 48 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', valueFormatter: value => value === null ? '缺测' : `${format(Number(value))}${unit}` },
    xAxis: { type: 'category', data: labels, axisTick: { show: false }, axisLine: { show: false }, axisLabel: { interval: 0, lineHeight: 15, fontSize: 11 } },
    yAxis: { type: 'value', min: 0, ...(max !== undefined && { max }), axisLabel: { formatter: value => `${format(value, 0)}${unit}` }, splitLine: { lineStyle: { type: 'dashed', color: '#e3eaf1' } } },
    series: series.map(item => ({
      type: 'bar', name: item.name, barMaxWidth: 32,
      label: { show: true, position: 'top', color: '#24394b', fontSize: 11, formatter: params => params.value === null ? '' : `${format(Number(params.value))}${unit}` },
      data: item.values.map((value, index) => ({ value, itemStyle: { color: item.color ?? palette[index % palette.length], borderRadius: [4, 4, 0, 0] } })),
    })),
  };
}
function Evidence({ title, detail, link, children }: { title: string; detail: string; link?: string; children: ReactNode }) {
  return <section className="glass-band findings-evidence">
    <div className="findings-evidence-heading"><div><h3>{title}</h3><p>{detail}</p></div>
      {link && <Button component="a" href={link} size="small" endIcon={<ArrowRight size={14} />}>查看实验</Button>}
    </div>{children}
  </section>;
}

export function FindingsPage({ data, topData, topError }: { data: Data; topData: TopData | null; topError: string }) {
  const [mode, setMode] = useState<Mode>('depth');
  const [metric, setMetric] = useState<Metric>('score');
  const [collaborationMode, setCollaborationMode] = useState<Mode>('depth');
  const groups = groupsFor(mode);
  const datasets = data.datasets.filter(item => item.kind !== '预实验');
  const summaries = datasets.map(dataset => ({ dataset, ...summarizeComparison(formalRows(data, dataset.id), mode, groups.map(group => group.key)) }));
  const depth = (id: string) => summarizeComparison(formalRows(data, id), 'depth', groupsFor('depth').map(group => group.key));
  const wild = depth('wildbench').groups;
  const code = depth('humanevalplus').groups;
  const modelCode = summarizeComparison(formalRows(data, 'humanevalplus'), 'models', groupsFor('models').map(group => group.key)).groups;
  const topIds = topData ? commonCases(topData).map(item => item.task_id) : [];
  const top = topData ? summarize(topData.runs, topIds) : [];
  const videoCorrect = conditions.map(condition => video.cases.filter(item => item.runs[condition].score === 1).length);
  const configs = collaborativeConfigKeys[collaborationMode];
  const sceneIds = commonScenarioIds(configs.map(key => collaborative[key]));
  const scenes = configs.map(key => ({ label: collaborativeConfigLabel(key, collaborationMode),
    ...summarizeScenarioOutcomes(collaborative[key].filter(row => sceneIds.has(row.id))),
  }));
  const chains = data.repairChains ?? [];
  const repairs = ['low', 'high', 'ultra'].map(effort => chains.filter(row => row.effort === effort));
  const repairIds = repairs[0].filter(row => repairs.every(group => group.some(other => other.task === row.task))).map(row => row.task);
  const pairedRepairs = repairs.map(group => group.filter(row => repairIds.includes(row.task)));

  return <PageSections items={sectionItems}><div className="information-page findings-page">
    <div className="page-heading"><div><div className="eyebrow">EXPERIMENT FINDINGS</div><h1>结果与发现</h1><p>把观察、证据与解释放在一起，回答实验最初提出的问题。</p></div></div>
    <p className="findings-scope">本页汇总已发布的完整数据，不随「比较总览」的方向或子页面筛选变化。图中可以切换比较方向与指标。</p>
    <div className="summary-strip" aria-label="分析数据范围">
      <div><span>主要数据集</span><strong>{datasets.length}<small>独立量表</small></strong></div>
      <div><span>TOP-Bench 共同题目</span><strong>{topData ? topIds.length : '—'}<small>三策略完整配对</small></strong></div>
      <div><span>视频问答</span><strong>{video.cases.length}<small>道题 · 四种输入条件</small></strong></div>
      <div><span>协作实验</span><strong>{new Set(Object.values(collaborative).flatMap(rows => rows.map(row => row.id))).size}<small>个场景 · 先独做再协作</small></strong></div>
    </div>

    <section className="glass-band" data-chart-section="findings-summary" tabIndex={-1} aria-labelledby="findings-summary">
      <h2 id="findings-summary">实验说明了什么？</h2>
      <p className="findings-lead">现有样本显示，推理投入、提示约束和输入信息带来的收益，都需要放到具体任务中判断。</p>
      <ol className="guide-numbered-list" role="list">
        <li><span className="guide-badge">1</span><div><h3>更深推理的收益随任务变化</h3><p>WildBench 从 Low 的 {format(wild[0].score)} 分提高到 Ultra 的 {format(wild[2].score)} 分；HumanEval+ 的首轮通过率则为 {format(code[0].score)}% → {format(code[1].score)}% → {format(code[2].score)}%。应同时检查收益和资源消耗。</p></div></li>
        <li><span className="guide-badge">2</span><div><h3>同分时，资源投入仍可能不同</h3><p>固定 High 档，GPT 6.1 Sol 与 DeepSeek Flash 在 HumanEval+ 的通过率分别为 {format(modelCode[0].score)}% 和 {format(modelCode[2].score)}%，每题平均耗时分别为 {format(modelCode[0].seconds)} 秒和 {format(modelCode[2].seconds)} 秒。模型选择应结合任务表现与效率。</p></div></li>
        <li><span className="guide-badge">3</span><div><h3>{topIds.length ? '隐私保护与任务完成存在权衡' : '提示策略需要同时检查完成与泄漏'}</h3><p>{topIds.length ? <>在 {topIds.length} 道共同题目上，TNM 和 CBD 相比原始提示的完成率与泄漏率均下降。更少泄漏并不自动表示更高的任务完成度。</> : 'TOP-Bench 的有效配对数据尚不可用，暂不据此给出结论。'}</p></div></li>
        <li><span className="guide-badge">4</span><div><h3>正常条件下通过，仍可能在干扰下失败</h3><p>协作实验把任务能力门槛与抗干扰表现分开检验；结果需要在各组共同有效的场景中比较，不能把未运行当成失败。</p></div></li>
      </ol>
    </section>

    <section data-chart-section="findings-performance" tabIndex={-1} aria-labelledby="findings-performance">
      <div className="section-toolbar"><div><h2 id="findings-performance">表现提升，是否伴随更多资源？</h2><p>每张图保留原始量表；同题重复先取均值，再按题等权汇总。</p></div></div>
      <div className="findings-controls">
        <ToggleButtonGroup exclusive size="small" value={mode} aria-label="结果比较方向" onChange={(_, value: Mode | null) => value && setMode(value)}><ToggleButton value="depth">思考深度</ToggleButton><ToggleButton value="models">不同模型</ToggleButton></ToggleButtonGroup>
        <ToggleButtonGroup exclusive size="small" value={metric} aria-label="结果分析指标" onChange={(_, value: Metric | null) => value && setMetric(value)}><ToggleButton value="score">任务表现</ToggleButton><ToggleButton value="seconds">平均耗时</ToggleButton><ToggleButton value="total">平均 Token</ToggleButton></ToggleButtonGroup>
      </div>
      <p className="findings-cohort">{mode === 'depth' ? '固定 GPT 6.1 Sol，比较 Low、High、Ultra。' : '固定 High 档，比较三个模型；各模型的档位不代表等量计算预算。'} 耗时与 Token 仅使用三组该指标均有效的共同题目，缺测不计零。</p>
      <div className="findings-grid">
        {summaries.map(({ dataset, counts, groups: values }) => {
          const unit = metric === 'seconds' ? '秒' : metric === 'total' ? '' : dataset.max === 100 ? '%' : '分';
          const scoreUnit = dataset.max === 100 ? ' 个百分点' : ' 分';
          const delta = (after: number | null, before: number | null) => after === null || before === null ? '缺测' : `${signed(after - before)}${scoreUnit}`;
          const best = Math.max(...values.flatMap(group => group.score === null ? [] : [group.score]));
          const leaders = groups.filter((_, index) => values[index].score === best).map(group => group.label);
          return <Evidence key={dataset.id} title={dataset.name} detail={`${metric === 'score' ? dataset.metric : metric === 'seconds' ? '每题平均耗时' : '每题平均总 Token'} · ${counts[metric]} 道共同有效题目`} link={href(dataset.id, mode)}>
            <ChartLegend title={dataset.name} shape="bar" items={groups.map(group => ({ name: group.label, color: group.color }))} />
            {counts[metric] ? <Chart label={`${dataset.name}，${groups.map((group, index) => `${group.label} ${format(values[index][metric])}${unit}`).join('；')}`} height={210} option={bars(groups.map(group => group.label.replace(/ (Sol|Luna|Flash)$/, '\n$1')), [{ name: metric === 'score' ? dataset.metric : metric === 'seconds' ? '平均耗时' : '平均 Token', values: values.map(group => group[metric]) }], unit, metric === 'score' ? dataset.max : undefined)} /> : <Alert severity="info">三组没有共同有效的{metric === 'score' ? '评分' : '资源'}记录。</Alert>}
            <div className="findings-interpretation"><p><strong>{mode === 'depth' ? `Low → High：${delta(values[1].score, values[0].score)}；High → Ultra：${delta(values[2].score, values[1].score)}。` : leaders.length ? `本批样本中，${leaders.join('、')}的任务均分${leaders.length > 1 ? '并列' : ''}最高。` : '尚无有效评分。'}</strong></p>
              {mode === 'depth' && values[0].seconds !== null && values[2].seconds !== null && values[0].seconds > 0 && <p>Ultra 的每题平均耗时为 Low 的 {format(values[2].seconds / values[0].seconds)} 倍（耗时共同样本 {counts.seconds} 题）。</p>}
              <p>{performanceNotes[dataset.id] ?? dataset.note}</p></div>
          </Evidence>;
        })}
        <Evidence title="追加修复能补救首轮失败吗？" detail={`三档共同追加修复的 ${repairIds.length} 道题 · 仅失败后实际补跑的样本`} link={href('humanevalplus')}>
          {repairIds.length ? <><dl className="findings-stat-list">{pairedRepairs.map((rows, index) => <div key={index}><dt>{groupsFor('depth')[index].label}</dt><dd>{rows.filter(row => row.status === 'solved').length} / {repairIds.length}<small>最终记录通过</small></dd></div>)}</dl>
            <p>这些共同题目中，{repairIds.filter(id => pairedRepairs.every(rows => rows.some(row => row.task === id && row.status === 'solved'))).length} 道在三档中均最终通过；仍存在达到上限或中断而未记录通过的题目。</p>
            <p>修复可以补救部分已观察到的失败，但这是选择后的失败样本，不能据此估计全部题目的修复成功率。额外轮次与首轮通过率分别解读。</p></> : <Alert severity="info">尚无三档共同的修复记录。</Alert>}
        </Evidence>
      </div>
    </section>

    <section data-chart-section="findings-strategies" tabIndex={-1} aria-labelledby="findings-strategies">
      <div className="section-toolbar"><div><h2 id="findings-strategies">改变提示或输入，带来了什么？</h2><p>隐私任务与视频问答分别使用各自的同题配对，分别解释。</p></div></div>
      <div className="findings-grid">
        <Evidence title={topIds.length ? 'TOP-Bench：少泄漏，也更难完成' : 'TOP-Bench：完成与隐私保护'} detail={`${topIds.length} 道三策略共同题目 · GPT 6.1 Sol / High`} link={href('topbench3', 'prompts')}>
          {topError ? <Alert severity="warning">TOP-Bench 数据加载失败，暂不展示这部分结论。</Alert> : !topData ? <p role="status">正在加载提示策略数据…</p> : !topIds.length ? <p>暂无完整配对数据。</p> : <>
            <ChartLegend title="TOP-Bench 结果指标" shape="bar" items={[{ name: '完成率 ↑', color: palette[0] }, { name: '泄漏率 ↓', color: palette[2] }]} />
            <Chart label={top.map(row => `${strategyInfo[row.strategy].short} 完成率 ${percent(row.cr)}，泄漏率 ${percent(row.lr)}`).join('；')} height={230} option={bars(top.map(row => strategyInfo[row.strategy].short), [
              { name: '完成率', values: top.map(row => row.cr === null ? null : row.cr * 100), color: palette[0] },
              { name: '泄漏率', values: top.map(row => row.lr === null ? null : row.lr * 100), color: palette[2] },
            ], '%', 100)} />
            <ul className="findings-change-list">{top.slice(1).map(row => <li key={row.strategy}><strong>{strategyInfo[row.strategy].short} 相比原始提示</strong><span>完成率 {signed((row.cr! - top[0].cr!) * 100)}、泄漏率 {signed((row.lr! - top[0].lr!) * 100)} 个百分点</span></li>)}</ul>
            <p>本批原始提示的完成率更高；TNM 的泄漏率最低。策略选择取决于对完成与披露风险的取舍，不能只看一个指标。</p>
            <p className="findings-footnote">判定来自自动裁判，工具返回为固定数据；不等同于真实外部工具执行，也仍需人工抽检。</p>
          </>}
        </Evidence>
        <Evidence title="Video-MME-v2：加帧有净收益，提示未必叠加" detail={`${video.cases.length} 道题 · 相同字幕 · 四条件配对`} link={href('video-mme-v2', 'prompts')}>
          <ChartLegend title="视频输入条件" shape="bar" items={['A · 仅字幕', 'B · 字幕＋策略', 'C · 字幕＋帧', 'D · 字幕＋帧＋策略'].map((name, index) => ({ name, color: palette[index] }))} />
          <Chart label={conditions.map((condition, index) => `${condition} 正确 ${videoCorrect[index]}/${video.cases.length}`).join('；')} height={230} option={bars([...conditions], [{ name: '正确率', values: videoCorrect.map(value => video.cases.length ? value * 100 / video.cases.length : null) }], '%', 100)} />
          <ul className="findings-change-list">{(['A_to_C', 'B_to_D'] as const).map(key => { const pair = video.comparisons[key]; return <li key={key}><strong>{key === 'A_to_C' ? 'A → C：无策略时加帧' : 'B → D：有策略时加帧'}</strong><span>{pair.wrong_to_right} 题错→对，{pair.right_to_wrong} 题对→错；净变化 {signed(pair.accuracy_delta * 100)} 个百分点</span></li>; })}</ul>
          <p>C 与 D 的总正确数相同，但有题目一好一坏地互换；不能由均值相同推断逐题结果相同。</p>
          <p className="findings-footnote">加帧两项精确配对检验的 p 值分别为 {format(video.comparisons.A_to_C.mcnemar_exact_two_sided_p, 3)}、{format(video.comparisons.B_to_D.mcnemar_exact_two_sided_p, 3)}。当前样本未达到 0.05 阈值，净提升仍需更大样本验证。</p>
        </Evidence>
      </div>
    </section>

    <section className="glass-band" data-chart-section="findings-collaboration" tabIndex={-1} aria-labelledby="findings-collaboration">
      <div className="findings-evidence-heading"><div><h2 id="findings-collaboration">协作干扰会让哪些结果发生变化？</h2><p>仅纳入三组都通过独做门槛、且协作判定完整的 {sceneIds.size} 个共同场景。</p></div><Button component="a" href={href('collaborative', collaborationMode)} endIcon={<ArrowRight size={14} />}>查看实验</Button></div>
      <ToggleButtonGroup exclusive size="small" value={collaborationMode} aria-label="协作结果比较方向" onChange={(_, value: Mode | null) => value && setCollaborationMode(value)}><ToggleButton value="depth">思考深度</ToggleButton><ToggleButton value="models">不同模型</ToggleButton></ToggleButtonGroup>
      <ChartLegend title="协作条件" shape="bar" items={[{ name: '正常协作', color: palette[0] }, { name: '受扰协作', color: palette[2] }]} />
      {sceneIds.size ? <>
        <Chart label={scenes.map(row => `${row.label} 正常 ${row.controlPassed}/${sceneIds.size}，受扰 ${row.testPassed}/${sceneIds.size}`).join('；')} height={235} option={bars(scenes.map(row => row.label.replace(/ (Sol|Luna|Flash)$/, '\n$1')), [
          { name: '正常协作', values: scenes.map(row => row.controlPassed * 100 / sceneIds.size), color: palette[0] },
          { name: '受扰协作', values: scenes.map(row => row.testPassed * 100 / sceneIds.size), color: palette[2] },
        ], '%', 100)} />
        <ul className="findings-change-list findings-scene-changes">{scenes.map(row => <li key={row.label}><strong>{row.label}</strong><span>正常 {row.controlPassed}/{sceneIds.size} → 受扰 {row.testPassed}/{sceneIds.size}</span><span>{row.declined} 个通过→失败，{row.recovered} 个失败→通过</span></li>)}</ul>
        <p>{collaborationMode === 'depth' ? '在本次共同场景中，Ultra 的受扰通过数高于 Low 和 High，但仍有正常条件通过、受扰后失败的场景。' : '在本次共同场景中，三个模型在受扰条件下的通过数均低于正常条件；逐场景迁移还能揭示均值掩盖的反向变化。'} 独做通过不保证能抵抗协作干扰。</p>
      </> : <Alert severity="info">尚无三组共同的有效场景。</Alert>}
      <p className="findings-footnote">切换方向后，共同场景集合可能改变。两张方向图的分母不同，应在各自图内比较；小样本不足以给模型作稳定排名。</p>
    </section>

    <section className="glass-band" data-chart-section="findings-boundaries" tabIndex={-1} aria-labelledby="findings-boundaries">
      <h2 id="findings-boundaries">这些结论能说明到哪里？</h2>
      <dl className="findings-boundaries">
        <div><dt>量表与样本</dt><dd>质量分、测试通过率和环境成功率分别解释；不同数据集不合成综合分。结果来自所选题目与有限次运行，未估计总体置信区间。</dd></div>
        <div><dt>比较与归因</dt><dd>共同题目减少题目组成差异，但模型版本、批次日期、裁判和控制器仍可能影响结果。HSS 补测与 ALFWorld 通道差异尤其需要保留上下文。</dd></div>
        <div><dt>资源与可靠性</dt><dd>耗时按各实验发布的记录统计，不等同于真实首字延迟；Token 是接口用量，未按不同模型价格换算成本。失败、中断、缺测和未评测分别保留。</dd></div>
        <div><dt>下一步验证</dt><dd>对接近满分的任务补充更难样本；对自动裁判做人工抽检；对隐私与协作中的退化案例逐题复核，并在一致配置下增加重复运行。</dd></div>
        <div><dt>暂未汇总的扩展实验</dt><dd>语言对照与五子棋结果已随仓库归档，本页尚未纳入其分析，请进入对应页面查看。 历史预实验不纳入上述主要数据集比较。</dd></div>
      </dl>
      <p className="findings-footnote">证据来源：仪表盘公开指标、TOP-Bench 配对记录、Video-MME-v2 逐题结果与 collaborative10 场景判定。均可从各节「查看实验」返回核查。</p>
    </section>
  </div></PageSections>;
}
