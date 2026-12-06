import { useEffect, useState } from 'react';
import { RecordFieldFlow } from './RecordFieldFlow';
import type { FieldValues, RecordFieldMapping } from './RecordFieldFlow';
import { Box, Typography } from '@mui/material';
import { ArrowRight, ChartNoAxesCombined, ClipboardList, Database, Layers3, ShieldCheck } from 'lucide-react';

const questions = [
  ['思考深度如何影响任务表现？', '在同一道题上比较 Sol 的 Low、High、Ultra，观察不同推理档位下的任务表现。'],
  ['模型之间的差异会随任务类型变化吗？', '固定 High 档，同题比较 Sol、Luna 与 DeepSeek Flash，分别观察不同任务类型。'],
  ['交互与修复如何改变任务结果？', '观察代码首轮失败后需要几轮修复才首次通过，以及环境交互中的动作和失败反馈如何分布。'],
  ['提示策略如何影响完成度与隐私保护？', '在 TOP-Bench 的同题上比较原始提示、TNM、CBD，观察完成和泄漏结果的变化。'],
  ['视频采样帧与策略提示能带来多少增益？', '在相同字幕和题目下比较四种输入条件，检查净正确率变化以及每题的得失。'],
  ['协作干扰会改变原本可完成的任务吗？', '在通过独做门槛的共同场景中比较正常与受扰协作，观察通过转失败及失败转通过的结果迁移。'],
];

const stages = [
  { title: '实验设计', icon: ClipboardList, text: '先确定研究问题、共同题目、对照条件和评分规则。开放回答按各自量表评分，代码按测试判定，环境任务按目标是否完成判定。' },
  { title: '采集与归档', icon: Database, text: '先从任务清单取题号，按模型和推理档位分别运行。归档时用运行号关联同一次作答、评测结果与可用的请求或动作日志；耗时和 Token 来自请求记录及接口用量，并非从答案长度估算。模型版本、温度和系统提示以批次实际记录为准，未记录的不推断。原始归档和派生数据分开保存，清洗不覆盖原件。' },
  { title: '整合与清洗', icon: Layers3, text: '开放问答与 HSS 从逐行 JSON 结果读取，HumanEval+ 与 ALFWorld 从运行记录 JSON 读取。两类来源分别把 elapsed_seconds 和 duration_seconds 对齐为 seconds；题号统一为字符串，用于同一数据集内的同题比较。正式主图按实验阶段筛选，缺失数值保留为 null；重复运行和重复记录按下方规则区分。' },
  { title: '脱敏与发布', icon: ShieldCheck, text: '原始对话、系统提示、工具输出、日志路径和凭据不进入前端数据。发布前检查身份信息与敏感字段，仪表盘只使用白名单内的结构化指标，不公开原始结果包。' },
  { title: '分类与分析', icon: ChartNoAxesCombined, text: '动作类别、修复状态等由事件和评测记录派生，保留失败和中断案例。先汇总同题重复评分，再按题等权比较；HSS 与 WildBench 的资源与评分关系只在同题内分析，不作因果解释。' },
];

const stageOutputs = ['实验条件与评分规则', '原始作答与请求日志', '对齐后的结构化记录', '白名单指标', '同题比较与失败分类'];

const sourceExample = {
  task_id: 'EP000', model: 'gpt-6.1-sol', phase: 'initial', reasoning_effort: 'max',
  task_success: true, base_status: 'pass', plus_status: 'pass', total_tokens: 31045, reasoning_tokens: 886,
};
const publishedExample = {
  dataset: 'humanevalplus', task: 'EP000', model: 'gpt-6.1-sol', phase: 'initial',
  effort: 'ultra', rawEffort: 'max', score: 100, baseStatus: 'pass', plusStatus: 'pass', total: 31045, reasoning: 886,
};

const codeStyle = { m: 0, mt: 1, p: 1.5, minWidth: 0, bgcolor: '#f3f6f8', color: '#24394b', borderRadius: '8px', fontSize: '.8125rem', lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } as const;

const cleaningCases = [
  ['缺失或无效的数值如何处理？', '“没记录”不等于 0。数值字段只接受有限的非负数字，例如字符串 "120" 或负数 -1 都转为 null；有效的数字 0 则保留。'],
  ['未评测与明确失败有什么区别？', '以代码任务为例，task_success 为 false 时 score 为 0；没有布尔型评测结果时 score 为 null，不按失败计算。'],
  ['重复作答与不同实验阶段如何区分？', '导出按来源、来源条目和运行号校验唯一标识；撞号会报错，不静默覆盖。运行号不同的同题重复作答可以保留，比较时先做同题汇总；修复链独立展示。'],
];

function GuideBadge({ children }: { children: string | number }) {
  return <span className="guide-badge" aria-hidden="true">{children}</span>;
}

const recordMappings: RecordFieldMapping[] = [
  { title: '题号对齐', links: [{ source: 'task_id', target: 'task' }], source: { task_id: sourceExample.task_id }, rule: '题号统一为字符串，供同一数据集内的跨条件配对使用。', target: { task: publishedExample.task } },
  { title: '档位映射', links: [{ source: 'reasoning_effort', target: 'effort' },{ source: 'reasoning_effort', target: 'rawEffort' }], source: { reasoning_effort: sourceExample.reasoning_effort }, rule: '仅对指定的 Sol 正式首轮批次将 max 映射为 ultra；原标签另存为 rawEffort。', target: { effort: publishedExample.effort, rawEffort: publishedExample.rawEffort } },
  { title: '评分转换', links: [{ source: 'task_success', target: 'score' }], source: { task_success: sourceExample.task_success }, rule: '明确成功映射为 100，明确失败映射为 0；缺少布尔判定时保留 null。', target: { score: publishedExample.score } },
  { title: '测试判定', links: [{ source: 'base_status', target: 'baseStatus' },{ source: 'plus_status', target: 'plusStatus' }], source: { base_status: sourceExample.base_status, plus_status: sourceExample.plus_status }, rule: '统一字段命名，保留基础测试和加强测试的独立判定。', target: { baseStatus: publishedExample.baseStatus, plusStatus: publishedExample.plusStatus } },
  { title: 'Token 保留', links: [{ source: 'total_tokens', target: 'total' },{ source: 'reasoning_tokens', target: 'reasoning' }], source: { total_tokens: sourceExample.total_tokens, reasoning_tokens: sourceExample.reasoning_tokens }, rule: '分别保留总 Token 与推理 Token。总量不再额外加一次推理 Token。', target: { total: publishedExample.total, reasoning: publishedExample.reasoning } },
  { title: '元数据补全', links: [{ source: 'model', target: 'model' },{ source: 'phase', target: 'phase' }], source: { model: sourceExample.model, phase: sourceExample.phase }, rule: '保留模型和阶段标签，并由数据集归属补充 dataset 字段。', target: { dataset: publishedExample.dataset, model: publishedExample.model, phase: publishedExample.phase } },
];
const fieldLines = (record: FieldValues) => Object.entries(record)
  .map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n');

function RecordExample() {
  const answers = [
    ['哪些记录进入正式主图？', '开放问答与 HSS 使用 formal；HumanEval+ 和 ALFWorld 使用 initial。因此 EP000 进入 HumanEval+ 首轮比较。历史预实验与修复记录不混入正式主图，TOP-Bench 按提示策略单独统计。'],
    ...cleaningCases,
  ];
  return <section className="guide-cleaning-subsection" aria-labelledby="guide-record" data-chart-section="guide-record" tabIndex={-1}>
    <h3 id="guide-record">一条记录如何进入仪表盘</h3>
    <Typography component="p" variant="body2">以 HumanEval+ 的 EP000 为例，展开数据处理流程中的字段对齐与指标发布。来源是已归档的正式首轮运行索引，不是 API 原始响应；输出是同一次运行在仪表盘中的公开指标。</Typography>
    <figure className="guide-record-figure" aria-labelledby="guide-record-caption">
      <figcaption id="guide-record-caption"><span>图 02</span> 来源字段 → 处理规则 → 公开指标</figcaption>
      <p className="guide-record-hint guide-code-desktop-hint">悬浮字段或连线可预览转换规则，点击可固定查看。「补充」标识表示由数据集归属增加的字段。</p>
      <RecordFieldFlow source={sourceExample} target={publishedExample} mappings={recordMappings} />
      <div className="guide-record-mobile">
      <p className="guide-record-hint">每行对应同一次运行中的一组字段，按来源、规则和输出依次阅读。</p>
      <table className="guide-field-map" aria-label="EP000 来源字段与公开指标逐项对照">
        <thead><tr><th scope="col">来源字段</th><th scope="col">处理规则</th><th scope="col">公开指标</th></tr></thead>
        <tbody>{recordMappings.map(({ source, rule, target }) => <tr key={Object.keys(source)[0]}>
          <td data-label="来源字段"><code>{fieldLines(source)}</code></td>
          <td data-label="处理规则"><span className="guide-field-rule"><ArrowRight size={16} aria-hidden="true" />{rule}</span></td>
          <td data-label="公开指标"><code>{fieldLines(target)}</code></td>
        </tr>)}</tbody>
      </table>
      <details className="guide-record-json">
        <summary>查看两侧完整 JSON 字段节选</summary>
        <div className="guide-json-grid">
          <div><h3>归档运行索引</h3><pre><code>{JSON.stringify(sourceExample, null, 2)}</code></pre></div>
          <div><h3>仪表盘公开指标</h3><pre><code>{JSON.stringify(publishedExample, null, 2)}</code></pre></div>
        </div>
      </details>
      </div>
    </figure>
    <div className="guide-faq" aria-label="数据处理常见问题">
      {answers.map(([question, answer]) => <div className="guide-qa-item" key={question}>
        <h4 className="guide-qa-question"><GuideBadge>Q</GuideBadge><span>{question}</span></h4>
        <div className="guide-qa-answer"><GuideBadge>A</GuideBadge><p>{answer}</p></div>
      </div>)}
    </div>
  </section>;
}

const fields = [
  ['题目与条件', '数据集、题号、模型和档位来自任务清单及运行元数据。同题比较使用题号对齐；只对指定的 Sol 批次将 max 展示为 Ultra，保留原标签。'],
  ['评分与通过状态', '来自裁判、测试或环境结果。缺少评分不等于失败；有明确未通过记录才计为未通过。不同数据集不合成为总分。'],
  ['耗时与 Token', '来自请求记录和接口用量回报。未记录则留空；输出 Token 已含推理 Token，不重复相加。'],
  ['修复与动作', '首次通过、耗尽、中断及动作分类来自评测或事件日志的后处理，不是原始采集字段，也不与首轮得分混算。'],
];

export function TaskGuide() {
  const [videoAvailable, setVideoAvailable] = useState(false);
  const videoUrl = import.meta.env.BASE_URL + 'data-workflow.mp4';
  useEffect(() => {
    const controller = new AbortController();
    fetch(videoUrl, { method: 'HEAD', signal: controller.signal })
      .then(response => setVideoAvailable(response.ok && response.headers.get('content-type')?.startsWith('video/') === true))
      .catch(() => {});
    return () => controller.abort();
  }, [videoUrl]);
  return <Box className="information-page" sx={{ '& h2': { mb: 1.5 }, '& h3': { m: 0 }, '& p': { mt: 0.5, mb: 0, color: 'text.secondary', lineHeight: 1.75 } }}>
    <div className="page-heading"><div><div className="eyebrow">RESEARCH METHOD</div><h1>任务说明</h1><p>实验目的、对照设计与可比较指标的处理流程</p></div></div>

    <section className="glass-band" aria-labelledby="guide-purpose" data-chart-section="guide-purpose" tabIndex={-1}>
      <h2 id="guide-purpose">实验目的</h2>
      <p>我们希望了解：在不同类型的 AI 任务中，增加推理投入、改变模型、调整提示或引入协作，是否能改善回答质量与任务完成度，以及这些变化伴随怎样的耗时、Token 消耗和可靠性风险。</p>
      <p>通过同题对照，把「表现是否提升」「为此投入多少资源」「在哪些条件下仍会失败」放在一起分析，为选择模型、推理档位和提示策略提供依据。结论限定于实际采集的题目、运行配置与评测规则。</p>
    </section>

    <section className="glass-band" aria-labelledby="guide-design" data-chart-section="guide-design" tabIndex={-1}>
      <h2 id="guide-design">实验内容与方法</h2>
      <Box component="dl" className="guide-experiment-design">
        <div><dt>任务表现与资源</dt><dd>覆盖开放问答、图像理解、代码生成和环境交互。固定 GPT 6.1 Sol 比较 Low、High、Ultra；另固定 High 档比较 Sol、Luna 和 DeepSeek Flash。分别记录质量分或通过率，以及耗时和 Token。</dd></div>
        <div><dt>失败反馈与修复</dt><dd>将正式首轮与后续修复分开，观察首轮失败后实际追加运行的样本，统计首次通过轮次、达到上限和中断状态；环境动作是否被接受与任务最终是否成功分别记录。</dd></div>
        <div><dt>隐私保护提示</dt><dd>在 TOP-Bench 的同题上比较原始提示、任务必要最小化（TNM）和情境边界披露（CBD），同时检查完成率与泄漏率。使用三策略评测均完整的题目，工具返回为固定数据。</dd></div>
        <div><dt>视频输入与策略</dt><dd>在 Video-MME-v2 同题中比较仅字幕、字幕＋策略、字幕＋采样帧、字幕＋帧＋策略四种条件；以逐题配对识别错→对和对→错的变化，结合正确率、耗时和 Token 解读。</dd></div>
        <div><dt>协作与抗干扰</dt><dd>在 collaborative10 场景中先检查独做能力，再比较正常协作与受扰协作。跨配置比较仅使用各组都满足独做门槛、且协作判定完整的共同场景。</dd></div>
        <div><dt>汇总与解释</dt><dd>先对同题重复运行取均值，再按题等权汇总；各数据集保留独立量表，资源比较也要求对应指标完整配对。缺失保留为空，未评测不算失败；小样本、跨批次和自动裁判的局限随结论一同说明。</dd></div>
      </Box>
      <p>语言对照与五子棋为扩展实验，公开结果已随仓库归档，可进入对应页面查看。已发布结果的主要观察集中在「结果与发现」中。</p>
    </section>

    <section className="glass-band" aria-labelledby="guide-questions" data-chart-section="guide-questions" tabIndex={-1}>
      <h2 id="guide-questions">研究问题</h2>
      <ol className="guide-numbered-list" role="list">
        {questions.map(([title, question], index) => <li key={title}>
          <GuideBadge>{index + 1}</GuideBadge>
          <div><h3>{title}</h3><Typography component="p" variant="body2">{question}</Typography></div>
        </li>)}
      </ol>
    </section>

    <section className="glass-band" aria-labelledby="guide-workflow" data-chart-section="guide-workflow" tabIndex={-1}>
      <h2 id="guide-workflow">各阶段处理规则</h2>
      <ol className="guide-numbered-list" role="list">
        {stages.map(({ title, text }, index) => <li key={title}>
          <GuideBadge>{index + 1}</GuideBadge>
          <div><h3>{title}</h3><Typography component="p" variant="body2">{text}</Typography></div>
        </li>)}
      </ol>
    </section>

    <section className="glass-band guide-cleaning" aria-labelledby="guide-cleaning" data-chart-section="guide-cleaning" tabIndex={-1}>
      <h2 id="guide-cleaning">数据清洗</h2>
      <p>从归档记录到公开指标，以下按处理流程、记录实例、示意视频与字段来源展开。</p>
    <section className="guide-cleaning-subsection" aria-labelledby="guide-pipeline" data-chart-section="guide-pipeline" tabIndex={-1}>
      <h3 id="guide-pipeline">数据处理流程</h3>
    <figure className="guide-pipeline" aria-labelledby="guide-pipeline-caption">
      <figcaption id="guide-pipeline-caption"><span>图 01</span> 数据处理流程与阶段产物</figcaption>
      <ol role="list">
        {stages.map(({ title, icon: Icon }, index) => <li key={title}>
          <div className="guide-pipeline-marker"><div className="dataset-icon"><Icon size={19} aria-hidden="true" /></div><span>{String(index + 1).padStart(2, '0')}</span></div>
          <div><strong>{title}</strong><span className="guide-pipeline-output">{stageOutputs[index]}</span></div>
          {index < stages.length - 1 && <ArrowRight className="guide-pipeline-arrow" size={16} aria-hidden="true" />}
        </li>)}
      </ol>
    </figure>

    </section>

    <RecordExample />

    <section className="guide-cleaning-subsection" aria-labelledby="guide-video" data-chart-section="guide-video" tabIndex={-1}>
      <Box sx={{ maxWidth: 820 }}>
        <Typography component="h3" variant="subtitle1" id="guide-video">
          数据处理示意视频（15 秒）
        </Typography>
        {videoAvailable ? <Box
          component="video"
          aria-labelledby="guide-video"
          src={videoUrl}
          poster={`${import.meta.env.BASE_URL}data-workflow-poster.webp`}
          controls
          playsInline
          preload="none"
          width={960}
          height={540}
          sx={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '16 / 9', borderRadius: 1, bgcolor: '#101f2f' }}
        /> : <Typography variant="body2">此工作区尚未导入示意视频。</Typography>}
        <Box component="details" sx={{ mt: 1.25 }}>
          <Box component="summary" sx={{ cursor: 'pointer', width: 'fit-content', fontSize: '0.875rem' }}>
            展开前端指标 JSON 节选（EP000）
          </Box>
          <Box component="pre" sx={codeStyle}><code>{JSON.stringify(publishedExample, null, 2)}</code></Box>
        </Box>
      </Box>
    </section>

    <section className="guide-cleaning-subsection" aria-labelledby="guide-fields" data-chart-section="guide-fields" tabIndex={-1}>
      <h3 id="guide-fields">字段来源与处理示例</h3>
      <Box component="dl" sx={{ m: 0, '& > div': { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '9rem minmax(0, 1fr)' }, gap: { xs: 0.5, sm: 2 }, py: 1.5, borderTop: '1px solid', borderColor: 'divider' }, '& dt': { fontWeight: 700 }, '& dd': { m: 0, color: 'text.secondary', lineHeight: 1.75 } }}>
        {fields.map(([label, rule]) => <div key={label}><dt>{label}</dt><dd>{rule}</dd></div>)}
      </Box>
    </section>

    </section>

    <div className="method-note"><ShieldCheck size={19} aria-hidden="true" /><div><strong>实验边界</strong><p>现有 HSS 结果是在图片题上比较条件，不是有图／无图对照；CrossMath 尚未采集，不计入现有结果。</p></div></div>
  </Box>;
}