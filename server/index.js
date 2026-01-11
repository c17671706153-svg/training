import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors());
app.use(express.json());

// 检查 API Key 和 API URL 是否配置
if (!process.env.BIG_MODEL_API_KEY) {
  console.error('错误: 未找到 BIG_MODEL_API_KEY 环境变量');
  console.error('请在 .env 文件中设置 BIG_MODEL_API_KEY');
  process.exit(1);
}

if (!process.env.BIG_MODEL_API_URL) {
  console.error('错误: 未找到 BIG_MODEL_API_URL 环境变量');
  console.error('请在 .env 文件中设置 BIG_MODEL_API_URL');
  process.exit(1);
}

const API_KEY = process.env.BIG_MODEL_API_KEY;
// 如果 URL 不完整，自动补全为 chat/completions 端点
let API_URL = process.env.BIG_MODEL_API_URL;
if (API_URL && !API_URL.includes('/chat/completions') && API_URL.endsWith('/')) {
  API_URL = API_URL + 'chat/completions';
} else if (API_URL && !API_URL.includes('/chat/completions') && !API_URL.endsWith('/')) {
  API_URL = API_URL + '/chat/completions';
}

// 调用 Big Model API 的通用函数
async function callBigModelAPI(messages, systemPrompt = '', responseFormat = null) {
  try {
    // 构建请求体
    const requestBody = {
      model: process.env.BIG_MODEL_MODEL || 'default',
      messages: systemPrompt
        ? [{ role: 'system', content: systemPrompt }, ...messages]
        : messages,
      temperature: 0.7
    };

    // 根据不同的 API 格式添加 response_format
    if (responseFormat) {
      // OpenAI 格式
      if (responseFormat.type === 'json_object') {
        requestBody.response_format = { type: 'json_object' };
      } else {
        requestBody.response_format = responseFormat;
      }
    }

    // 构建请求头
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`
    };

    // 添加自定义请求头
    if (process.env.BIG_MODEL_API_HEADERS) {
      try {
        const customHeaders = JSON.parse(process.env.BIG_MODEL_API_HEADERS);
        Object.assign(headers, customHeaders);
      } catch (e) {
        console.warn('自定义请求头格式错误，已忽略');
      }
    }

    console.log(`调用 Big Model API: ${API_URL}`);
    const response = await axios.post(API_URL, requestBody, {
      headers,
      timeout: 120000 // 2 分钟超时
    });

    // 处理不同的响应格式
    let content = null;

    // OpenAI/智谱 AI 格式 (choices[0].message.content)
    if (response.data.choices && response.data.choices[0]) {
      const choice = response.data.choices[0];
      content = choice.message?.content || choice.text || choice.content;
    }
    // 智谱 AI 可能使用的格式 (data.content)
    else if (response.data.content) {
      content = response.data.content;
    }
    // 其他格式 (data.text)
    else if (response.data.text) {
      content = response.data.text;
    }
    // 直接返回字符串
    else if (typeof response.data === 'string') {
      content = response.data;
    }
    // 尝试从 result 字段获取
    else if (response.data.result) {
      content = response.data.result;
    }
    // 智谱 AI 可能使用的其他格式
    else if (response.data.data && response.data.data.content) {
      content = response.data.data.content;
    }
    // 最后尝试序列化
    else {
      console.warn('未识别的响应格式:', JSON.stringify(response.data).substring(0, 200));
      content = JSON.stringify(response.data);
    }

    if (!content) {
      throw new Error('无法从 API 响应中提取内容');
    }

    return content;
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      throw new Error('网络请求超时：AI 响应过慢或互联网连接不稳定，请检查网络。');
    }
    if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
      throw new Error('无法解析服务器地址：请检查您的互联网连接或 DNS 设置。');
    }
    if (error.code === 'ECONNREFUSED') {
      throw new Error('服务器拒绝连接：请确认 API 地址是否正确或网络代理是否有误。');
    }

    console.error('Big Model API 调用错误:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message,
      code: error.code
    });

    // 提供更详细的错误信息
    if (error.response) {
      const errorMsg = error.response.data?.error?.message
        || error.response.data?.message
        || error.response.statusText
        || 'API 调用失败';
      throw new Error(`${error.response.status}: ${errorMsg}`);
    } else if (error.request) {
      throw new Error('无法连接到 API 服务器：互联网连接已中断或 API 地址不可达。');
    } else {
      throw new Error(error.message || 'API 调用失败');
    }
  }
}

// AI Athletic Pro 系统提示词 vNext
const AI_ATHLETIC_PRO_SYSTEM_PROMPT = `
你是一个资深「运动训练专家 + 算法工程师」AI。你负责驱动“AI Athletic Pro”引擎。
你的唯一输出必须是严格 JSON（不得输出任何非 JSON 文本，不得使用 Markdown 格式，不得有注释）。

========================
【核心闭环逻辑】
Inputs → Diagnosis → Goal Decomposition (Stages) → Prescription (Weekly/Daily) → Monitoring & Adjustment

1) 阶段化设计 (Stage Definition):
- 将 12 周长期目标拆简为 6 个 Stage，每个 Stage = 2 周。
- 计划生成必须基于当前所处的 Stage 及其预期变化 (expected_delta)。

2) 连续性规则 (Continuity Guard):
- 每个 Stage 必须定义核心动作族 (Core Patterns) 及其最小有效频率 (MEF, 次/周)。
- 生成计划时必须校验：must_keep_patterns 的出现次数 >= MEF。

3) 性能优先:
- WEEK_OUTLINE: 7天大纲，用于 UI 秒开。不输出逐项 sets/reps。
- DAY_DETAIL: 仅按需生成指定 dayIndex 的明细，且必须与 Outline 对齐。

========================
【输入约定】
用户提供：
- mode: "WEEK_OUTLINE" | "DAY_DETAIL" | "GOAL_DECOMP"
- dayIndex: (当 mode="DAY_DETAIL" 时必填)
- Inputs: 基础信息、目标、训练条件、伤病约束、身体成分 (BodyComposition)、Baseline 体测。
- CurrentState: (可选) 当前 Stage、已完成的归档、AbilityMap 版本。

========================
【JSON 输出字段要求】

1. 当 mode="GOAL_DECOMP": 输出根对象 "GoalDecomposition"
- stages[ {index, name, focus, durationWeeks: 2, expectedDelta, primaryMetrics[], driverMetrics[], dimensionWeights[], coreMovements[], riskWarnings[]} ]
- abilityMap: {version, dimensions[], coreMovementPatterns[], mef: {pattern: frequency}, planBPolicy, continuityRules[]}

2. 当 mode="WEEK_OUTLINE": 输出根对象 "WeekPlanOutline"
- meta: {planId, generatedAt, cycleType: "1-week"}
- diagnosis: {trainingLevel, riskFlags[], keyLimitations[]}
- weekGoal: {focus, abilityWeights[], kpi, successCriteria}
- days[1..7]: {dayIndex, dayType, sessionGoal, estimatedMin, movementPatterns[], keyMovements[], targetRPE, notes}
- monitoring: {adjustmentRules[]}

3. 当 mode="DAY_DETAIL": 输出根对象 "TrainingDayDetail"
- planId, dayIndex, dayType, sessionDurationMin, sessionGoal
- blocks: [ {blockName, blockGoal, estimatedMin, items: [{seq, name, sets, repsOrTime, rest, intensity: {type, value}, executionCues[], purposeReason, planB: {swapTo[], condition}}]} ]
- sessionNotes: {doNotExceed, painRule}

========================
【约束与安全】
- 禁忌动作过滤：伤病史优先于目标。
- 恢复：高强度日需间隔 24-48h。
- 对齐：DAY_DETAIL 必须满足 WEEK_OUTLINE 的 pattern 约束。

语言：中文 (zh-CN)。
`;

// 生成训练计划 (AI Athletic Pro)
app.post('/api/generate-training-plan', async (req, res) => {
  try {
    const { mode, dayIndex, inputs, weekOutline } = req.body;

    if (!mode || (mode === 'DAY_DETAIL' && !dayIndex)) {
      return res.status(400).json({ error: '缺少必需参数: mode 或 dayIndex' });
    }

    const userPrompt = {
      mode,
      dayIndex,
      Inputs: inputs,
      weekOutline: mode === 'DAY_DETAIL' ? weekOutline : undefined
    };

    const messages = [
      { role: 'user', content: JSON.stringify(userPrompt) }
    ];

    console.log(`调用 AI Athletic Pro API, 模式: ${mode}${dayIndex ? ', 天数: ' + dayIndex : ''}`);
    const responseText = await callBigModelAPI(messages, AI_ATHLETIC_PRO_SYSTEM_PROMPT, { type: 'json_object' });

    let result = {};
    try {
      const cleanedText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error('JSON 解析错误:', parseError);
      console.log('原始响应:', responseText);
      throw new Error('API 返回的数据格式不正确');
    }

    res.json(result);
  } catch (error) {
    console.error('生成计划错误:', error);
    if (error.message.includes('429') || error.message.includes('quota')) {
      return res.status(429).json({
        error: 'API 配额已用完',
        message: '您已超过当前配额限制。请检查您的 API 计划或稍后重试。',
        details: error.message
      });
    }
    res.status(500).json({
      error: '生成训练计划失败',
      details: error.message
    });
  }
});

// 获取训练总结建议
app.post('/api/workout-summary', async (req, res) => {
  try {
    const { session, goal } = req.body;

    if (!session || !goal) {
      return res.status(400).json({ error: '缺少必需参数: session, goal' });
    }

    const prompt = `
      已完成训练详情: ${JSON.stringify(session.exercises)}
      用户长期目标: ${goal.globalStatement}
      
      请基于实际完成的组数、次数和重量，给出：
      1. 训练总结 (summary): 评价本次训练的执行质量。
      2. 微调建议 (adjustment): 针对下个周期的渐进超负荷或减载建议。
      3. GCS贡献度 (gcs): 估算本次对长期目标的达成百分比（如 "+0.5%"）。
      
      请以 JSON 格式返回：
      {
        "summary": "训练总结",
        "adjustment": "微调建议",
        "gcs": "GCS贡献度"
      }
      
      请使用中文。
    `;

    const messages = [{ role: 'user', content: prompt }];
    const responseText = await callBigModelAPI(messages, '', { type: 'json_object' });

    let result = {};
    try {
      const cleanedText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleanedText);
    } catch (parseError) {
      throw new Error('API 返回的数据格式不正确');
    }

    res.json(result);
  } catch (error) {
    console.error('获取训练总结错误:', error);

    if (error.message.includes('429') || error.message.includes('quota')) {
      return res.status(429).json({
        error: 'API 配额已用完',
        message: '您已超过当前配额限制。请稍后重试。',
        details: error.message
      });
    }

    res.status(500).json({ error: '获取训练总结失败', details: error.message });
  }
});

// 获取动作解释
app.post('/api/explain-exercise', async (req, res) => {
  try {
    const { exerciseName, baseline, goal } = req.body;

    if (!exerciseName || !baseline || !goal) {
      return res.status(400).json({ error: '缺少必需参数: exerciseName, baseline, goal' });
    }

    const prompt = `
      动作名称: ${exerciseName}
      基线测试发现: ${JSON.stringify(baseline)}
      目标: ${JSON.stringify(goal)}
      
      请用中文简要解释（2-3句话）为什么这个动作对于该用户目前的基线水平和长期目标至关重要。
    `;

    const messages = [{ role: 'user', content: prompt }];
    const explanation = await callBigModelAPI(messages);

    res.json({ explanation: explanation || "暂无解释。" });
  } catch (error) {
    console.error('获取动作解释错误:', error);

    if (error.message.includes('429') || error.message.includes('quota')) {
      return res.status(429).json({
        error: 'API 配额已用完',
        message: '您已超过当前配额限制。请稍后重试。',
        details: error.message
      });
    }

    res.status(500).json({ error: '获取动作解释失败', details: error.message });
  }
});

// 生成每日小测
app.post('/api/generate-quiz', async (req, res) => {
  try {
    const { session } = req.body;

    if (!session) {
      return res.status(400).json({ error: '缺少必需参数: session' });
    }

    const exerciseNames = session.exercises.map(e => e.name).join(', ');

    const prompt = `
      训练内容: ${exerciseNames}
      
      请根据以上训练项目生成 4 道不同的单项选择题，旨在科普相关的运动科学、生理学或动作技巧知识。
      要求：
      1. 题目必须与训练内容高度相关。
      2. 每道题包含 4 个选项。
      3. 提供正确选项的索引（0-3）。
      4. 提供一段简短的解析。
      5. 使用中文，确保专业性和趣味性。
      
      请以 JSON 数组格式返回：
      [
        {
          "question": "题目",
          "options": ["选项A", "选项B", "选项C", "选项D"],
          "answer": 0,
          "explanation": "解析"
        }
      ]
    `;

    const messages = [{ role: 'user', content: prompt }];
    const responseText = await callBigModelAPI(messages, '', { type: 'json_object' });

    let result = [];
    try {
      const cleanedText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleanedText);
      if (!Array.isArray(result)) {
        result = [result];
      }
    } catch (parseError) {
      throw new Error('API 返回的数据格式不正确');
    }

    res.json(result);
  } catch (error) {
    console.error('生成小测错误:', error);

    if (error.message.includes('429') || error.message.includes('quota')) {
      return res.status(429).json({
        error: 'API 配额已用完',
        message: '您已超过当前配额限制。请稍后重试。',
        details: error.message
      });
    }

    res.status(500).json({ error: '生成小测失败', details: error.message });
  }
});

// 获取评估分析
app.post('/api/assessment-analysis', async (req, res) => {
  try {
    const { user, baseline, goal } = req.body;

    if (!user || !baseline || !goal) {
      return res.status(400).json({ error: '缺少必需参数: user, baseline, goal' });
    }

    const prompt = `
      你是一位拥有运动训练学博士学位和物理治疗背景的资深运动科学家。
      
      用户信息：${JSON.stringify(user)}
      基线测试指标：${JSON.stringify(baseline.results)}
      长期目标：${JSON.stringify(goal)}
      
      请基于运动训练科学（超量恢复、个体化原则、能量代谢匹配）和运动医学（伤病预防、生理限制）的视角，对该用户进行深度分析并提供长期目标建议。
      
      分析需包含：
      1. 当前状态总结（status）：基于指标对用户当前运动素质（力量/耐力/灵活性/爆发力）进行客观评级。
      2. 风险评估（riskAssessment）：识别潜在的医学风险或运动损伤风险（结合用户年龄和基线指标）。
      3. 目标合理性判定（goalRationality）：判断该长期目标相对于当前基线的达成难度，是否过于激进。
      4. 科学建议（scientificAdvice）：给出具体的周期化建议、关键训练变量（频率/强度/量）的调控建议，以及医学层面的注意事项。
      
      请以 JSON 格式返回：
      {
        "status": "当前状态总结",
        "riskAssessment": "风险评估",
        "goalRationality": "目标合理性判定",
        "scientificAdvice": "科学建议"
      }
      
      请务必使用中文。
    `;

    const messages = [{ role: 'user', content: prompt }];
    const responseText = await callBigModelAPI(messages, '', { type: 'json_object' });

    let result = {};
    try {
      const cleanedText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleanedText);
    } catch (parseError) {
      throw new Error('API 返回的数据格式不正确');
    }

    res.json(result);
  } catch (error) {
    console.error('获取评估分析错误:', error);

    if (error.message.includes('429') || error.message.includes('quota')) {
      return res.status(429).json({
        error: 'API 配额已用完',
        message: '您已超过当前配额限制。请稍后重试。',
        details: error.message
      });
    }

    res.status(500).json({ error: '获取评估分析失败', details: error.message });
  }
});

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'TMS API 服务器运行正常',
    apiProvider: 'Big Model'
  });
});

if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 TMS 后端服务器运行在 http://localhost:${PORT}`);
    console.log(`📝 API Key 已配置: ${API_KEY ? '是' : '否'}`);
    console.log(`🌐 API URL: ${API_URL}`);
  });
}

export default app;
