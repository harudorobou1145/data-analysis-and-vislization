import { useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, ToggleButton, ToggleButtonGroup } from '@mui/material';
import type { EChartsOption } from 'echarts';
import { arxivMathExclusionNote, arxivMathItem, summarizeArxivMath } from './ArxivMathPilot';
import { Chart } from './Chart';
import { FootnoteReference } from './PageFootnotes';
import { requestFlash } from './flash';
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
type Comparison = ReturnType<typeof summarizeComparison>;
const conditions = ['A', 'B', 'C', 'D'] as const;
const palette = ['#1877F2', '#118D57', '#D47716', '#8E5CD9'];
const signed = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${format(rounded === 0 ? 0 : rounded)}`;
};
const difference = (after: number | null, before: number | null) => after === null || before === null ? '未记录' : signed(after - before);
const ratio = (after: number | null, before: number | null) => after === null || before === null || before <= 0 ? '—' : format(after / before);
const href = (dataset: string, mode = 'depth') => `#${new URLSearchParams({ mode, dataset })}`;
const percent = (value: number | null) => value === null ? '—' : `${format(value * 100)}%`;
const seriesText = (summary: Comparison, mode: Mode, metric: Metric, unit: string) => summary.groups
  .map((group, index) => `${groupsFor(mode)[index].label} ${format(group[metric])}${unit}`).join('、');
const sectionItems = [
  ['findings-summary', '主要发现'], ['findings-performance', '推理档位'], ['findings-models', '模型对照'],
  ['findings-strategies', '提示与输入'], ['findings-language', '语言对照'], ['findings-repairs', '交互与修复'],
  ['findings-collaboration', '协作干扰'], ['findings-boundaries', '适用范围与局限'],
] as const;

function bars(labels: string[], series: { name: string; values: (number | null)[]; color?: string }[], unit = '', max?: number): EChartsOption {
  return {
    aria: { enabled: true },
    textStyle: { fontFamily: 'DM Sans Variable, Microsoft YaHei, sans-serif', color: '#637381', fontSize: 11 },
    grid: { left: 52, right: 16, top: 26, bottom: 44 },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', valueFormatter: value => value === null ? '缺测' : `${format(Number(value))}${unit}` },
    xAxis: { type: 'category', data: labels.map(label => label.replace(/ (Sol|Luna|Flash)$/, '\n$1')), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { interval: 0, lineHeight: 15, fontSize: 11 } },
    yAxis: { type: 'value', min: 0, ...(max !== undefined && { max }), axisLabel: { formatter: value => `${format(value, 0)}${unit}` }, splitLine: { lineStyle: { type: 'dashed', color: '#d5e0eb' } } },
    series: series.map(item => ({
      type: 'bar', name: item.name, barMaxWidth: 28,
      label: { show: true, position: 'top', color: '#24394b', fontSize: 11, formatter: params => params.value === null ? '' : `${format(Number(params.value))}${unit}` },
      data: item.values.map((value, index) => ({ value, itemStyle: { color: item.color ?? palette[index % palette.length], borderRadius: [4, 4, 0, 0] } })),
    })),
  };
}
function SupportingFigure({ title, caption, children }: { title: string; caption: string; children: ReactNode }) {
  return <figure className="findings-figure" aria-label={title}>
    <h3>{title}<FootnoteReference text={caption} /></h3>{children}
  </figure>;
}
function ExperimentLink({ dataset, mode = 'depth', children }: { dataset: string; mode?: string; children: ReactNode }) {
  return <a className="findings-experiment-link" href={href(dataset, mode)} onClick={() => requestFlash()}>{children}</a>;
}

export function FindingsPage({ data, topData, topError }: { data: Data; topData: TopData | null; topError: string }) {
  const [collaborationMode, setCollaborationMode] = useState<Mode>('depth');
  const comparison = (id: string, mode: Mode = 'depth') => summarizeComparison(formalRows(data, id), mode, groupsFor(mode).map(group => group.key));
  const datasets = data.datasets.filter(item => item.kind !== '预实验');
  const subjective = comparison('subjective_60');
  const wild = comparison('wildbench');
  const hss = comparison('hss');
  const code = comparison('humanevalplus');
  const environment = comparison('alfworld');
  const modelSubjective = comparison('subjective_60', 'models');
  const modelWild = comparison('wildbench', 'models');
  const modelHss = comparison('hss', 'models');
  const modelCode = comparison('humanevalplus', 'models');
  const modelEnvironment = comparison('alfworld', 'models');
  const topIds = topData ? commonCases(topData).map(item => item.task_id) : [];
  const top = topData ? summarize(topData.runs, topIds) : [];
  const videoCorrect = conditions.map(condition => video.cases.filter(item => item.runs[condition].score === 1).length);
  const language = summarizeArxivMath();
  const configs = collaborativeConfigKeys[collaborationMode];
  const sceneIds = commonScenarioIds(configs.map(key => collaborative[key]));
  const scenes = configs.map(key => ({ label: collaborativeConfigLabel(key, collaborationMode),
    ...summarizeScenarioOutcomes(collaborative[key].filter(row => sceneIds.has(row.id))),
  }));
  const repairs = ['low', 'high', 'ultra'].map(effort => (data.repairChains ?? []).filter(row => row.effort === effort));
  const repairIds = repairs[0].filter(row => repairs.every(group => group.some(other => other.task === row.task))).map(row => row.task);
  const pairedRepairs = repairs.map(group => group.filter(row => repairIds.includes(row.task)));
  const repairTask = data.taskAliases?.get('humanevalplus')?.get('EP015') ?? 'EP015';
  const repairExample = pairedRepairs.map(group => group.find(row => row.task === repairTask));
  const sharedSolved = repairIds.filter(id => pairedRepairs.every(group => group.some(row => row.task === id && row.status === 'solved'))).length;

  return <PageSections items={sectionItems}><article className="information-page findings-page">
    <header className="page-heading"><h1>结果与发现</h1></header>
    <div className="summary-strip" aria-label="分析数据范围">
      <div><span>主要数据集</span><strong>{datasets.length}<small>独立量表</small></strong></div>
      <div><span>TOP-Bench 共同题目</span><strong>{topData ? topIds.length : '—'}<small>三策略完整配对</small></strong></div>
      <div><span>视频问答</span><strong>{video.cases.length}<small>道题 · 四种输入条件</small></strong></div>
      <div><span>协作实验</span><strong>{new Set(Object.values(collaborative).flatMap(rows => rows.map(row => row.id))).size}<small>个场景 · 先独做再协作</small></strong></div>
    </div>

    <section className="glass-band findings-chapter" data-chart-section="findings-summary" tabIndex={-1} aria-labelledby="findings-summary">
      <h2 id="findings-summary">主要发现</h2>
      <div className="findings-copy">
        <p>增加推理投入后，不同任务的变化并不一致。WildBench 的均分从 {format(wild.groups[0].score)} 分变为 {format(wild.groups[2].score)} 分，而 HumanEval+ 的首轮通过率为 {seriesText(code, 'depth', 'score', '%')}。这些结果还需要结合资源消耗和失败方式来看。</p>
        <p>相近的通过率可能对应不同耗时，提示约束会同时改变任务完成度与隐私泄漏。即使场景通过了独做门槛，在协作干扰下仍可能失败。这些结果按各数据集自己的量表解释，结论限于对应的样本范围。</p>
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-performance" tabIndex={-1} aria-labelledby="findings-performance">
      <h2 id="findings-performance">推理档位对任务表现与资源消耗的影响</h2>
      <div className="findings-reading-row">
        <div className="findings-copy">
          <p>固定模型为 GPT 6.1 Sol，WildBench 在 {wild.counts.score} 道共同题目上的均分为 {seriesText(wild, 'depth', 'score', ' 分')}。Low → High 和 High → Ultra 的变化分别为 {difference(wild.groups[1].score, wild.groups[0].score)} 分、{difference(wild.groups[2].score, wild.groups[1].score)} 分。均分上升的同时，Ultra 的每题平均耗时为 Low 的 {ratio(wild.groups[2].seconds, wild.groups[0].seconds)} 倍，总 Token 为 {ratio(wild.groups[2].total, wild.groups[0].total)} 倍。</p>
          <p>主观评分为 {seriesText(subjective, 'depth', 'score', ' 分')}，已接近 10 分上限；HSS 为 {seriesText(hss, 'depth', 'score', ' 分')}。HumanEval+ 三档首轮通过率为 {code.groups.map(group => `${format(group.score)}%`).join('、')}，ALFWorld 为 {environment.groups.map(group => `${format(group.score)}%`).join('、')}。样本得分接近满分，或题目本身较容易时，档位差异可能难以显现。</p>
          <p>选择推理档位时，需要把具体任务的得分变化和增加的资源消耗一起考虑。WildBench 使用自定义裁判，分数不对应官方榜单；HSS 的结果来自图片题上的条件比较，不能解释为有图／无图的增益。</p>
          <p className="findings-evidence-note">WildBench 耗时比较 {wild.counts.seconds} 题，Token 比较 {wild.counts.total} 题。<ExperimentLink dataset="wildbench">查看 WildBench 实验</ExperimentLink> · <ExperimentLink dataset="hss">查看 HSS 实验</ExperimentLink></p>
        </div>
        <SupportingFigure title="WildBench：三档评分对照" caption={`${wild.counts.score} 道共同题目 · 0–10 分 · 固定 GPT 6.1 Sol`}>
          <Chart option={bars(groupsFor('depth').map(group => group.label), [{ name: '平均评分', values: wild.groups.map(group => group.score) }], '', 10)} label={`WildBench 均分：${seriesText(wild, 'depth', 'score', '分')}`} height={218} />
        </SupportingFigure>
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-models" tabIndex={-1} aria-labelledby="findings-models">
      <h2 id="findings-models">不同模型的表现与资源消耗</h2>
      <div className="findings-reading-row">
        <div className="findings-copy">
          <p>固定 High 档，HumanEval+ 的首轮通过率为 {seriesText(modelCode, 'models', 'score', '%')}。每题平均耗时分别为 {modelCode.groups.map(group => `${format(group.seconds, 1)} 秒`).join('、')}，平均总 Token 分别为 {modelCode.groups.map(group => format(group.total, 0)).join('、')}。选择模型时，通过率和资源消耗需要一起看，单看其中一个指标不够。</p>
          <p>开放回答和图片任务也要按各自的量表比较。主观评分为 {seriesText(modelSubjective, 'models', 'score', ' 分')}；WildBench 为 {seriesText(modelWild, 'models', 'score', ' 分')}；HSS 为 {seriesText(modelHss, 'models', 'score', ' 分')}。这些量表不能相加得出综合排名。</p>
          <p>ALFWorld 的成功率为 {seriesText(modelEnvironment, 'models', 'score', '%')}。这组 ALFWorld 实验使用了不同的模型通道与控制器，HSS 的 DeepSeek 结果则来自后续补测。这里比较的是本次实验配置下的表现，不能把差异全部归因于模型本身；不同模型的 High 也不代表等量计算预算。</p>
          <p className="findings-evidence-note">HumanEval+ 评分 {modelCode.counts.score} 题、耗时 {modelCode.counts.seconds} 题、Token {modelCode.counts.total} 题。<ExperimentLink dataset="humanevalplus" mode="models">查看模型对照</ExperimentLink></p>
        </div>
        <SupportingFigure title="HumanEval+：每题平均耗时" caption={`${modelCode.counts.seconds} 道共同有效题目 · 固定 High · 通过率见正文`}>
          <Chart option={bars(['GPT 6.1 Sol', 'GPT 6 Luna', 'DeepSeek Flash'], [{ name: '每题平均耗时', values: modelCode.groups.map(group => group.seconds) }], 's')} label={`HumanEval+ 每题平均耗时：${seriesText(modelCode, 'models', 'seconds', '秒')}`} height={218} />
        </SupportingFigure>
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-strategies" tabIndex={-1} aria-labelledby="findings-strategies">
      <h2 id="findings-strategies">提示策略与视频输入条件的影响</h2>
      <div className="findings-reading-row findings-substudy">
        <div className="findings-copy">
          <h3>任务完成与隐私泄漏的权衡</h3>
          {topError ? <Alert severity="warning">TOP-Bench 数据加载失败，暂不展示这部分结论。</Alert> : !topData ? <p role="status">正在加载提示策略数据…</p> : !topIds.length ? <p>暂无三策略完整配对数据。</p> : <>
            <p>在 {topIds.length} 道共同题目上，原始提示的完成率为 {percent(top[0].cr)}，泄漏率为 {percent(top[0].lr)}。{top.slice(1).map(row => `${strategyInfo[row.strategy].short} 的完成率为 ${percent(row.cr)}、泄漏率为 ${percent(row.lr)}`).join('；')}。</p>
            <p>{top.slice(1).map(row => `${strategyInfo[row.strategy].short} 相比原始提示，完成率变化 ${difference(row.cr === null ? null : row.cr * 100, top[0].cr === null ? null : top[0].cr * 100)} 个百分点，泄漏率变化 ${difference(row.lr === null ? null : row.lr * 100, top[0].lr === null ? null : top[0].lr * 100)} 个百分点`).join('；')}。选择策略时，任务完成率和泄漏率需要一起看。仅凭泄漏率降低，还不足以判断整体效果是否更好。</p>
            <p>这些结果由同一模型在独立盲化上下文中自动判定，仍需人工抽检。工具返回的是固定数据，图中记录的选择关系不等同于真实外部工具执行。</p>
          </>}
          <p className="findings-evidence-note"><ExperimentLink dataset="topbench3" mode="prompts">查看 TOP-Bench 逐题结果</ExperimentLink></p>
        </div>
        {topIds.length > 0 && <SupportingFigure title="TOP-Bench：完成率与泄漏率" caption={`${topIds.length} 道三策略完整配对题目 · GPT 6.1 Sol / High`}>
          <ChartLegend title="TOP-Bench 结果指标" shape="bar" items={[{ name: '完成率 ↑', color: palette[0] }, { name: '泄漏率 ↓', color: palette[2] }]} />
          <Chart option={bars(top.map(row => strategyInfo[row.strategy].short), [{ name: '完成率', values: top.map(row => row.cr === null ? null : row.cr * 100), color: palette[0] }, { name: '泄漏率', values: top.map(row => row.lr === null ? null : row.lr * 100), color: palette[2] }], '%', 100)} label={top.map(row => `${strategyInfo[row.strategy].short} 完成率 ${percent(row.cr)}，泄漏率 ${percent(row.lr)}`).join('；')} height={218} />
        </SupportingFigure>}
      </div>
      <div className="findings-reading-row findings-substudy">
        <div className="findings-copy">
          <h3>视频输入条件的同题比较</h3>
          <p>Video-MME-v2 使用相同字幕，在 {video.cases.length} 道题上比较四种输入。A 仅字幕、B 字幕＋策略、C 字幕＋帧、D 字幕＋帧＋策略，正确题数依次为 {videoCorrect.map(value => `${value}/${video.cases.length}`).join('、')}。</p>
          <p>{(['A_to_C', 'B_to_D'] as const).map(key => { const pair = video.comparisons[key]; return `${key === 'A_to_C' ? '无策略时加帧（A → C）' : '有策略时加帧（B → D）'}，${pair.wrong_to_right} 题由错变对、${pair.right_to_wrong} 题由对变错，正确率净变化 ${signed(pair.accuracy_delta * 100)} 个百分点`; }).join('；')}。即使两个条件总正确数相同，逐题得失也可能不同。</p>
          <p>两项加帧对照的精确配对检验 p 值分别为 {format(video.comparisons.A_to_C.mcnemar_exact_two_sided_p, 3)}、{format(video.comparisons.B_to_D.mcnemar_exact_two_sided_p, 3)}，本批未达到 0.05 阈值。观察到的净提升还需要更大样本验证，也不能仅凭最终答对就推断模型用了哪一帧证据。</p>
          <p className="findings-evidence-note"><ExperimentLink dataset="video-mme-v2" mode="prompts">查看四条件逐题对照</ExperimentLink></p>
        </div>
        <SupportingFigure title="Video-MME-v2：四条件正确率" caption={`${video.cases.length} 道共同题目 · 四组使用相同字幕 · A–D 条件见正文`}>
          <Chart option={bars([...conditions], [{ name: '正确率', values: videoCorrect.map(value => video.cases.length ? value * 100 / video.cases.length : null) }], '%', 100)} label={conditions.map((condition, index) => `${condition} 正确 ${videoCorrect[index]}/${video.cases.length}`).join('；')} height={218} />
        </SupportingFigure>
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-language" tabIndex={-1} aria-labelledby="findings-language">
      <h2 id="findings-language">中日英提示词对照<FootnoteReference text={arxivMathExclusionNote} /></h2>
      <div className="findings-copy">
        <p>固定 GPT 6.1 Sol High，在 ArXivMath 的 {language.questions} 道题上分别用中文、日语和英文提示，取得 {language.answered}/{language.planned} 次有效作答。</p>
        {language.gradedQuestions > 0 ? <p>三语均已判分的 {language.gradedQuestions} 道题中，{language.languages.map(row => `${row.label}答对 ${row.correct} 题`).join('、')}，其中 {language.changedQuestions} 道题在三语之间出现判分差异。</p> : <p>暂无三语共同判分的题目。</p>}
        {language.timeQuestions > 0 && <p>在三语耗时记录齐全的 {language.timeQuestions} 道题上，耗时中位数为{language.languages.map(row => `${row.label} ${format(row.seconds, 1)} 秒`).join('、')}。</p>}
        {language.tokenQuestions > 0 && <p>在三语 Token 记录齐全的 {language.tokenQuestions} 道题上，总 Token 中位数为{language.languages.map(row => `${row.label} ${format(row.tokens, 0)}`).join('、')}。</p>}
        <p>各题每种语言仅纳入一次有效作答，结论限于本次抽样与模型配置。</p>
        <p className="findings-evidence-note"><ExperimentLink dataset={arxivMathItem.id} mode="prompts">查看语言对照的逐题结果</ExperimentLink></p>
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-repairs" tabIndex={-1} aria-labelledby="findings-repairs">
      <h2 id="findings-repairs">交互行为与追加修复结果</h2>
      <div className="findings-copy">
        {repairIds.length ? <>
          <p>追加修复只比较首轮失败后、三档都实际补跑的 {repairIds.length} 道题。最终有通过记录的题数为 {pairedRepairs.map((rows, index) => `${groupsFor('depth')[index].label} ${rows.filter(row => row.status === 'solved').length}/${repairIds.length}`).join('、')}，其中 {sharedSolved} 道题在三档中都最终有通过记录。</p>
          {repairExample.every(row => row?.firstPass != null) && <p>同一道题的修复过程也可能不同。第 {repairTask} 题首次通过所需的额外修复轮次为 {repairExample.map((row, index) => `${groupsFor('depth')[index].label} ${row!.firstPass} 轮`).join('、')}。这是该题的实际修复记录，不足以据此判断各档位是否存在稳定的优劣。</p>}
          <p>这些题是首轮失败后被选中补跑的样本，其通过比例不代表全部题目的修复成功率。统计保留了达到上限和中断的案例，尝试次数也不一定等于有效评测次数。首轮通过率、追加修复轮次和最终修复结果仍需分开看。</p>
        </> : <p>尚无三档共同的追加修复记录，暂不据此分析修复效果。</p>}
        <p>理解环境交互的成功率，还需要查看动作日志。ALFWorld 的三档成功率虽然接近，但动作是否被环境接受、是否重复尝试，以及成功或失败时的步数分布，仍能反映操作过程的差异。动作被环境接受不等于任务取得进展，比较轨迹时还需考虑控制器和模型通道的差异。</p>
        <p className="findings-evidence-note"><ExperimentLink dataset="humanevalplus">查看逐题修复轨迹</ExperimentLink> · <ExperimentLink dataset="alfworld">查看环境操作行为</ExperimentLink></p>
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-collaboration" tabIndex={-1} aria-labelledby="findings-collaboration">
      <h2 id="findings-collaboration">协作干扰下的任务表现</h2>
      <div className="findings-direction"><ToggleButtonGroup exclusive size="small" value={collaborationMode} aria-label="协作结果比较方向" onChange={(_, value: Mode | null) => value && setCollaborationMode(value)}><ToggleButton value="depth">思考深度</ToggleButton><ToggleButton value="models">不同模型</ToggleButton></ToggleButtonGroup></div>
      <div className="findings-reading-row">
        <div className="findings-copy">
          <p>协作实验先用独做评测检查任务能力，再比较正常协作和受扰协作。当前方向仅纳入三组均通过独做门槛、且两种协作判定完整的 {sceneIds.size} 个共同场景；未运行或缺少判定的记录不按失败处理。</p>
          {sceneIds.size ? <>
            <p>{scenes.map(row => `${row.label} 从正常协作的 ${row.controlPassed}/${sceneIds.size} 通过，变为受扰协作的 ${row.testPassed}/${sceneIds.size}`).join('；')}。</p>
            <p>逐个场景看，{scenes.map(row => `${row.label} 有 ${row.declined} 个场景由通过变为失败，${row.recovered} 个由失败变为通过`).join('；')}。独做通过说明具备完成这些任务的能力，但不能保证受到协作干扰后仍能通过。</p>
          </> : <p>尚无三组共同的有效场景，暂不进行跨配置比较。</p>}
          <p>切换比较方向后，纳入的共同场景和分母可能改变，因此应在各自方向内比较。场景数量有限，各场景的干扰内容和协作过程也不同。这些比例可以帮助找到具体的退化案例，还不足以给模型排出稳定的名次。</p>
          <p className="findings-evidence-note"><ExperimentLink dataset="collaborative" mode={collaborationMode}>查看场景对照与结果迁移</ExperimentLink></p>
        </div>
        {sceneIds.size > 0 && <SupportingFigure title="正常协作与受扰协作" caption={`${sceneIds.size} 个三组共同有效场景 · ${collaborationMode === 'depth' ? '固定 GPT 6.1 Sol' : '固定 High 档'}`}>
          <ChartLegend title="协作条件" shape="bar" items={[{ name: '正常协作', color: palette[0] }, { name: '受扰协作', color: palette[2] }]} />
          <Chart option={bars(scenes.map(row => row.label.replace(/ (Sol|Luna|Flash)$/, '\n$1')), [{ name: '正常协作', values: scenes.map(row => row.controlPassed * 100 / sceneIds.size), color: palette[0] }, { name: '受扰协作', values: scenes.map(row => row.testPassed * 100 / sceneIds.size), color: palette[2] }], '%', 100)} label={scenes.map(row => `${row.label} 正常 ${row.controlPassed}/${sceneIds.size}，受扰 ${row.testPassed}/${sceneIds.size}`).join('；')} height={218} />
        </SupportingFigure>}
      </div>
    </section>

    <section className="glass-band findings-chapter" data-chart-section="findings-boundaries" tabIndex={-1} aria-labelledby="findings-boundaries">
      <h2 id="findings-boundaries">结论适用范围与研究局限</h2>
      <div className="findings-copy">
        <p><strong>量表与样本。</strong>质量分、测试通过率和环境成功率分别解释，不合并成综合分。结果来自所选题目与有限次运行，未估计总体置信区间；接近满分的任务需要更难样本继续区分。</p>
        <p><strong>比较与归因。</strong>使用共同题目减少了题目组成的差异，但模型版本、批次、裁判和控制器仍可能影响结果。观察到分数、耗时与 Token 同时变化，不等于确认了因果关系。</p>
        <p><strong>资源与可靠性。</strong>记录的请求耗时不等同于首字延迟，Token 未按模型价格换算费用。失败、中断、缺测和未评测分别保留；自动裁判和退化案例仍需人工复核，并在一致配置下增加重复运行。</p>
        <p><strong>分析范围。</strong>本页分析使用主要数据集与 ArXivMath 三语实验的结果。历史预实验不纳入上述比较。<ExperimentLink dataset="model-duel" mode="models">查看五子棋对战</ExperimentLink></p>
        <p className="findings-evidence-note">证据来自仪表盘公开指标、TOP-Bench 配对记录、Video-MME-v2 与 ArXivMath 逐题结果及 collaborative10 场景判定，可通过各节实验入口核查。</p>
      </div>
    </section>
  </article></PageSections>;
}
