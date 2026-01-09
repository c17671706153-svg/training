
import React, { useState, useEffect, useMemo } from 'react';
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line, AreaChart, Area
} from 'recharts';
import {
  Activity,
  Target,
  ChevronRight,
  Plus,
  CheckCircle2,
  Dumbbell,
  BrainCircuit,
  Settings,
  ArrowLeft,
  Loader2,
  Edit3,
  User,
  ClipboardList,
  Calendar,
  LayoutGrid,
  History,
  ShieldCheck,
  ShieldAlert,
  Zap,
  HelpCircle,
  Bell,
  Search,
  PenLine,
  Home,
  Compass,
  Trophy,
  Flame,
  Timer,
  BarChart3,
  Archive,
  AlertTriangle,
  GitBranch,
  TrendingUp,
  Clock,
  Layers,
  Image as ImageIcon,
  Share2,
  MessageSquare,
  Heart,
  MoreHorizontal,
  Send,
  BookOpen,
  Info,
  Lightbulb,
  Award,
  ZapOff,
  Stethoscope,
  Microscope,
  Crosshair,
  Map,
  Navigation,
  Flag,
  Save,
  PlusCircle,
  FileText
} from 'lucide-react';
import {
  ViewState,
  UserProfile,
  Goal,
  GoalType,
  Assessment,
  AssessmentType,
  TrainingPlan,
  TrainingSession,
  Exercise,
  WeekPlanOutline,
  TrainingDayDetail,
  LoadMetrics,
  TrainingStage,
  TwoWeekArchive,
  PlanPatch
} from './types';
import { BATTERY_CONFIG } from './constants';
import { generateTrainingPlan, getWhyExplanation, generateDailyQuiz, QuizData, getAssessmentAnalysis, AssessmentAnalysis, getWorkoutSummaryAdvice } from './services/geminiService';

interface SharePost {
  id: string;
  userName: string;
  userAvatar?: string;
  content: string;
  image?: string;
  planTitle?: string;
  timestamp: string;
  likes: number;
  comments: number;
}

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('ONBOARD');
  const [user, setUser] = useState<UserProfile>({
    name: '',
    age: 25,
    gender: '男',
    experienceLevel: '入门',
    constraints: [],
    trainingConditions: '',
    injuryHistory: '',
    bodyComposition: {}
  });
  const [baseline, setBaseline] = useState<Assessment | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [plan, setPlan] = useState<TrainingPlan | null>(null);
  const [weekPlan, setWeekPlan] = useState<WeekPlanOutline | null>(null);
  const [dayDetail, setDayDetail] = useState<TrainingDayDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<TrainingSession | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loadMetrics, setLoadMetrics] = useState<LoadMetrics>({
    weeklyLoad: 0,
    acwr: 1.0,
    weeklyIncrease: 0,
    status: 'green'
  });

  const [goalInputs, setGoalInputs] = useState<Record<string, string>>({
    [GoalType.FAT_LOSS]: '',
    [GoalType.STRENGTH]: '',
    [GoalType.ENDURANCE]: '',
    [GoalType.SPECIFIC_PERFORMANCE]: ''
  });

  // Quiz State
  const [quizzes, setQuizzes] = useState<QuizData[] | null>(null);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [isQuizSubmitted, setIsQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [isQuizFinished, setIsQuizFinished] = useState(false);

  // Assessment Analysis State
  const [asmtAnalysis, setAsmtAnalysis] = useState<AssessmentAnalysis | null>(null);
  const [isAsmtAnalyzing, setIsAsmtAnalyzing] = useState(false);

  // Discovery State
  const [posts, setPosts] = useState<SharePost[]>([
    {
      id: '1',
      userName: '力量勇士',
      content: '今天完成了第一周的周期计划，感觉主训练A非常有挑战性，Gemini AI 推荐的动作真的很科学！',
      planTitle: '周期 1: 力量基础构建',
      timestamp: '2小时前',
      likes: 24,
      comments: 5
    }
  ]);
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostImage, setNewPostImage] = useState<string | null>(null);
  const [attachPlan, setAttachPlan] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('tms_user_state_v52');
    if (saved) {
      const data = JSON.parse(saved);
      setUser(data.user || user);
      setGoal(data.goal);
      setBaseline(data.baseline);
      setPlan(data.plan);
      setWeekPlan(data.weekPlan);
      setDayDetail(data.dayDetail);
      if (data.weekPlan) setView('HUB');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('tms_user_state_v52', JSON.stringify({ user, goal, baseline, plan, weekPlan, dayDetail }));
  }, [user, goal, baseline, plan, weekPlan, dayDetail]);

  const radarData = useMemo(() => {
    if (!baseline) return [];
    return baseline.results.map(r => ({
      subject: r.metric,
      A: r.value,
      fullMark: Math.max(r.value * 1.5, 100)
    }));
  }, [baseline]);

  const handleFinishProfile = (profile: UserProfile, baselineResults: any[]) => {
    setUser(profile);
    const asmt: Assessment = {
      id: `asmt-${Date.now()}`,
      type: AssessmentType.BASELINE,
      date: new Date().toISOString(),
      results: baselineResults,
      riskFlags: baselineResults.some((r: any) => r.value > 200 && r.metric.includes('RM')) ? ['极限负荷预警'] : baselineResults.some(r => r.metric.includes('灵活性') && r.value < 4) ? ['关节风险'] : []
    };
    setBaseline(asmt);
    if (!plan) setView('HUB');
    else setView('PROFILE');
  };

  const handleSetGoalAndGenerate = async (type: GoalType) => {
    const detail = goalInputs[type];
    const g: Goal = {
      id: `g-${Date.now()}`,
      type,
      globalStatement: detail.trim() || `达成${type}`,
      targetValue: 0,
      unit: '',
      startDate: new Date().toISOString()
    };

    setGoal(g);
    if (!baseline) return;

    setIsLoading(true);
    try {
      const inputs = {
        name: user.name,
        age: user.age,
        gender: user.gender,
        experience: user.experienceLevel,
        goal: g.globalStatement,
        conditions: user.trainingConditions,
        injury: user.injuryHistory,
        bodyComposition: user.bodyComposition,
        baseline: baseline.results
      };

      // 第一步：获取目标拆解 (Stages & AbilityMap)
      const decompResult = await generateTrainingPlan('GOAL_DECOMP', inputs);
      const newPlan: TrainingPlan = {
        id: `plan-${Date.now()}`,
        goalId: g.id,
        stages: decompResult.stages,
        currentStageIndex: 0,
        abilityMap: decompResult.abilityMap,
        archives: []
      };
      setPlan(newPlan);

      // 第二步：根据当前阶段生成第一周大纲
      const currentState = {
        currentStage: newPlan.stages[0],
        abilityMap: newPlan.abilityMap
      };
      const outline = await generateTrainingPlan('WEEK_OUTLINE', inputs, undefined, undefined, currentState);
      setWeekPlan(outline);
      setView('HUB');
    } catch (e) {
      console.error("生成计划失败", e);
      alert("生成计划失败，请检查网络或 API 配置");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFetchExplanation = async (ex: Exercise) => {
    if (!baseline || !goal) return;
    setExplanation("分析中...");
    try {
      const result = await getWhyExplanation(ex.name, baseline, goal);
      setExplanation(result);
    } catch (e) {
      console.error("获取解释失败", e);
      setExplanation("暂时无法获取生物力学分析。");
    }
  };

  const submitQuizAnswer = () => {
    if (selectedQuizOption === null || !quizzes) return;
    const currentQuiz = quizzes[currentQuizIndex];
    if (selectedQuizOption === currentQuiz.answer) {
      setQuizScore(prev => prev + 1);
    }
    setIsQuizSubmitted(true);
  };

  const handleEnterQuiz = async () => {
    if (!activeSession) {
      alert("请先选择今日训练内容。");
      return;
    }

    setIsLoading(true);
    try {
      const quizResults = await generateDailyQuiz(activeSession);
      setQuizzes(quizResults);
      setCurrentQuizIndex(0);
      setSelectedQuizOption(null);
      setIsQuizSubmitted(false);
      setQuizScore(0);
      setIsQuizFinished(false);
      setView('DAILY_QUIZ');
    } catch (e) {
      console.error("生成小测失败", e);
      alert("无法加载小测内容，请稍后再试。");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFetchDayDetail = async (dayIndex: number) => {
    if (!weekPlan || !user || !goal || !baseline) return;
    setIsLoading(true);
    try {
      const inputs = {
        name: user.name,
        age: user.age,
        gender: user.gender,
        experience: user.experienceLevel,
        goal: goal.globalStatement,
        conditions: user.trainingConditions,
        injury: user.injuryHistory,
        bodyComposition: user.bodyComposition,
        baseline: baseline.results
      };
      const detail = await generateTrainingPlan('DAY_DETAIL', inputs, dayIndex, weekPlan);

      // 将 TrainingDayDetail 转换为 TrainingSession 以兼容 UI
      const session: TrainingSession = {
        id: `session-${Date.now()}`,
        date: new Date().toISOString(),
        title: detail.sessionGoal || `${detail.dayType} 训练`,
        exercises: detail.blocks.flatMap(block => block.items.map(item => ({
          name: item.name,
          sets: item.sets,
          reps: item.repsOrTime,
          rpe: item.intensity.type === 'RPE' ? Number(item.intensity.value) : 0,
          pattern: block.blockName,
          rest: item.rest,
          executionPoints: item.executionCues.join('; '),
          purpose: item.purposeReason,
          isCompleted: false
        }))),
        status: 'pending'
      };

      setDayDetail(detail);
      setActiveSession(session);
      setView('TODAY_WORKOUT');
    } catch (e) {
      console.error("获取日明细失败", e);
      alert("获取日明细失败，请检查网络或 API 配置");
    } finally {
      setIsLoading(false);
    }
  };

  const handleNextQuiz = () => {
    if (!quizzes) return;
    if (currentQuizIndex < quizzes.length - 1) {
      setCurrentQuizIndex(prev => prev + 1);
      setSelectedQuizOption(null);
      setIsQuizSubmitted(false);
    } else {
      setIsQuizFinished(true);
    }
  };

  const handleLogExercise = (exerciseIdx: number, field: keyof Exercise, value: any) => {
    if (!activeSession) return;
    const updatedExercises = [...activeSession.exercises];
    updatedExercises[exerciseIdx] = { ...updatedExercises[exerciseIdx], [field]: value };
    setActiveSession({ ...activeSession, exercises: updatedExercises });
  };

  const submitTrainingSession = async () => {
    if (!activeSession || !goal || !plan) return;
    setIsLoading(true);
    try {
      const completedCount = activeSession.exercises.filter(e => e.isCompleted).length;
      const rate = Math.round((completedCount / activeSession.exercises.length) * 100);

      // 调用 AI 获取总结建议
      const advice = await getWorkoutSummaryAdvice(activeSession, goal);

      const updatedSession: TrainingSession = {
        ...activeSession,
        status: 'completed',
        completionRate: rate,
        gcsContribution: advice.gcs,
        microAdjustment: advice.adjustment,
        notes: advice.summary
      };

      const updatedSessions = plan.sessions.some(s => s.id === updatedSession.id)
        ? plan.sessions.map(s => s.id === updatedSession.id ? updatedSession : s)
        : [...plan.sessions, updatedSession];

      setPlan({ ...plan, sessions: updatedSessions });
      setActiveSession(updatedSession);
      setView('LOG_SUMMARY');
    } catch (e) {
      console.error("提交训练失败", e);
      alert("数据同步失败，请重试。");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddCustomSession = () => {
    const emptySession: TrainingSession = {
      id: `custom-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      title: '自定义训练课',
      exercises: Array(8).fill(null).map((_, i) => ({
        name: `${i + 1}. `,
        sets: 0,
        reps: '',
        rpe: 0,
        pattern: '',
        rest: '',
        executionPoints: '',
        purpose: '',
        isCompleted: false
      })),
      status: 'pending'
    };
    setActiveSession(emptySession);
    setView('CUSTOM_SESSION');
  };

  const handleSaveCustomSession = () => {
    if (!activeSession) return;
    const validExercises = activeSession.exercises.filter(e => e.name.trim().length > 3);
    if (validExercises.length === 0) {
      alert("请至少填入一个训练项目名称。");
      return;
    }
    setActiveSession({ ...activeSession, exercises: validExercises });
    setView('TODAY_WORKOUT');
  };

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "上午好";
    if (hour < 18) return "下午好";
    return "晚上好";
  };

  const handleEnterAsmtHub = async () => {
    setView('ASMT_HUB');
    if (!asmtAnalysis && user && baseline && goal) {
      setIsAsmtAnalyzing(true);
      try {
        const analysis = await getAssessmentAnalysis(user, baseline, goal);
        setAsmtAnalysis(analysis);
      } catch (e) {
        console.error("评估分析失败", e);
      } finally {
        setIsAsmtAnalyzing(false);
      }
    }
  };

  const handleCreatePost = () => {
    if (!newPostContent.trim()) return;
    const newPost: SharePost = {
      id: Date.now().toString(),
      userName: user.name || 'TMS 用户',
      content: newPostContent,
      image: newPostImage || undefined,
      planTitle: attachPlan ? goal?.globalStatement : undefined,
      timestamp: '刚刚',
      likes: 0,
      comments: 0
    };
    setPosts([newPost, ...posts]);
    setNewPostContent('');
    setNewPostImage(null);
    setIsCreatingPost(false);
  };

  // --- Views ---

  const renderOnboarding = () => (
    <div className="flex flex-col items-center justify-center min-h-[90vh] text-center p-8 animate-in fade-in duration-700">
      <div className="w-24 h-24 bg-blue-500 rounded-3xl flex items-center justify-center mb-10 shadow-xl shadow-blue-200">
        <Activity size={48} className="text-white" />
      </div>
      <h1 className="text-4xl font-bold mb-4 text-slate-800 tracking-tight">TMS 智能训练</h1>
      <p className="text-slate-500 max-w-sm mb-12 leading-relaxed">
        Assessment-First 数据驱动的周期化系统。<br />助您科学地达成训练目标。
      </p>
      <button
        onClick={() => setView('USER_PROFILE')}
        className="w-full max-w-xs bg-blue-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 shadow-lg active:scale-95 transition-all"
      >
        立即开始 <ChevronRight size={20} />
      </button>
    </div>
  );

  const renderUserProfile = () => {
    const allMetrics = Array.from(new Set(Object.values(BATTERY_CONFIG).flat().map(m => m.label)))
      .map(label => {
        const found = Object.values(BATTERY_CONFIG).flat().find(m => m.label === label);
        return { label, unit: found?.unit || '' };
      });

    return (
      <div className="p-6 pb-20 max-w-2xl mx-auto space-y-8 animate-in slide-in-from-right duration-500">
        <header className="flex items-center gap-4">
          <button onClick={() => setView(plan ? 'PROFILE' : 'ONBOARD')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm">
            <ArrowLeft size={20} />
          </button>
          <h2 className="text-xl font-bold text-slate-800">{plan ? '编辑档案与约束' : '建立档案'}</h2>
        </header>

        <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const profile: UserProfile = {
            name: fd.get('name') as string || '勇士',
            age: Number(fd.get('age')),
            gender: fd.get('gender') as string,
            experienceLevel: fd.get('experience') as any,
            constraints: [],
            trainingConditions: fd.get('trainingConditions') as string || '',
            injuryHistory: fd.get('injuryHistory') as string || '',
            bodyComposition: {
              weight: Number(fd.get('bc_weight')) || undefined,
              bmi: Number(fd.get('bc_bmi')) || undefined,
              bodyFat: Number(fd.get('bc_bodyFat')) || undefined,
              visceralFat: Number(fd.get('bc_visceralFat')) || undefined,
              muscleMass: Number(fd.get('bc_muscleMass')) || undefined,
              fatMass: Number(fd.get('bc_fatMass')) || undefined,
              bmr: Number(fd.get('bc_bmr')) || undefined,
              water: Number(fd.get('bc_water')) || undefined,
              bodyAge: Number(fd.get('bc_bodyAge')) || undefined,
              skeletalMuscleRate: Number(fd.get('bc_skeletalMuscleRate')) || undefined,
              protein: Number(fd.get('bc_protein')) || undefined,
              boneMass: Number(fd.get('bc_boneMass')) || undefined,
            }
          };
          const results = allMetrics.map(m => ({
            metric: m.label,
            value: Number(fd.get(`metric_${m.label}`)) || 0,
            unit: m.unit
          })).filter(r => r.value > 0);
          handleFinishProfile(profile, results);
        }} className="space-y-8">

          {/* 基础信息 */}
          <div className="bg-white p-6 rounded-3xl shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-blue-500 flex items-center gap-2 uppercase tracking-widest"><User size={16} /> 基础信息</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-xs text-slate-400 mb-1 block">姓名 / 称呼</label>
                <input name="name" className="w-full bg-slate-50 border-none p-4 rounded-2xl outline-none focus:ring-1 focus:ring-blue-200" placeholder="怎么称呼您？" defaultValue={user.name} />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">年龄</label>
                <input name="age" type="number" className="w-full bg-slate-50 border-none p-4 rounded-2xl outline-none focus:ring-1 focus:ring-blue-200" placeholder="年龄" defaultValue={user.age} />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">性别</label>
                <select name="gender" className="w-full bg-slate-50 border-none p-4 rounded-2xl outline-none focus:ring-1 focus:ring-blue-200 appearance-none" defaultValue={user.gender}><option>男</option><option>女</option></select>
              </div>
              <div className="col-span-2">
                <label className="text-xs text-slate-400 mb-1 block">运动经验</label>
                <select name="experience" className="w-full bg-slate-50 border-none p-4 rounded-2xl outline-none focus:ring-1 focus:ring-blue-200 appearance-none" defaultValue={user.experienceLevel}>
                  <option value="入门">入门 (0-1年)</option>
                  <option value="中级">中级 (1-3年)</option>
                  <option value="高级">高级 (3年以上)</option>
                </select>
              </div>
            </div>
          </div>

          {/* 训练条件 P-PROFILE_EDIT */}
          <div className="bg-white p-6 rounded-3xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-amber-500 flex items-center gap-2 uppercase tracking-widest"><Dumbbell size={16} /> 训练条件</h3>
            <div>
              <p className="text-xs text-slate-400 mb-3 leading-relaxed">描述您的训练环境、可用器材情况（例如：大型商业健身房、只有一对哑铃、居家徒手等）。</p>
              <textarea
                name="trainingConditions"
                className="w-full bg-slate-50 border-none p-4 rounded-2xl outline-none focus:ring-1 focus:ring-blue-200 h-24 text-sm"
                placeholder="请输入您的训练条件..."
                defaultValue={user.trainingConditions}
              />
            </div>
          </div>

          {/* 伤病史 P-PROFILE_EDIT */}
          <div className="bg-white p-6 rounded-3xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-red-500 flex items-center gap-2 uppercase tracking-widest"><AlertTriangle size={16} /> 伤病史与约束</h3>
            <div>
              <p className="text-xs text-slate-400 mb-3 leading-relaxed">请填写过往伤病史、目前不适部位或医生建议的运动约束（例如：腰间盘突出、膝关节手术史等）。</p>
              <textarea
                name="injuryHistory"
                className="w-full bg-slate-50 border-none p-4 rounded-2xl outline-none focus:ring-1 focus:ring-blue-200 h-24 text-sm"
                placeholder="请输入您的伤病史或约束信息，若无请填“无”..."
                defaultValue={user.injuryHistory}
              />
            </div>
          </div>

          {/* 身体成分指标 (选填) P-BODY_COMP */}
          <div className="bg-white p-6 rounded-3xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-blue-500 flex items-center gap-2 uppercase tracking-widest"><ImageIcon size={16} /> 精细体测报告指标 (选填)</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">如果您有 InBody 或类似设备的测量报告，填写这些指标将使 AI 计划更加精准。数值仅作参考。</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'bc_weight', label: '体重', unit: 'kg' },
                { id: 'bc_bmi', label: 'BMI', unit: '' },
                { id: 'bc_bodyFat', label: '体脂率', unit: '%' },
                { id: 'bc_visceralFat', label: '内脏脂肪', unit: '级' },
                { id: 'bc_muscleMass', label: '肌肉量', unit: 'kg' },
                { id: 'bc_fatMass', label: '脂肪量', unit: 'kg' },
                { id: 'bc_bmr', label: '基础代谢', unit: 'kcal' },
                { id: 'bc_water', label: '体水分', unit: '%' },
                { id: 'bc_bodyAge', label: '体年龄', unit: '岁' },
                { id: 'bc_skeletalMuscleRate', label: '骨骼肌率', unit: '%' },
                { id: 'bc_protein', label: '蛋白质', unit: '%' },
                { id: 'bc_boneMass', label: '骨量', unit: 'kg' },
              ].map(field => (
                <div key={field.id} className="bg-slate-50 p-3 rounded-xl">
                  <label className="text-[10px] text-slate-400 block mb-1">{field.label}</label>
                  <div className="flex items-center gap-1">
                    <input
                      name={field.id}
                      type="number"
                      step="0.01"
                      className="w-full bg-transparent border-none outline-none text-sm font-bold"
                      placeholder="未填"
                      defaultValue={(user.bodyComposition as any)?.[field.id.replace('bc_', '')]}
                    />
                    <span className="text-[10px] text-slate-300 font-bold">{field.unit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 体测数据 */}
          <div className="bg-white p-6 rounded-3xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-emerald-500 flex items-center gap-2 uppercase tracking-widest"><ClipboardList size={16} /> 基线体测数据</h3>
            <div className="grid grid-cols-2 gap-3">
              {allMetrics.map(m => (
                <div key={m.label} className="bg-slate-50 p-3 rounded-xl">
                  <label className="text-[10px] text-slate-400 block mb-1">{m.label}</label>
                  <div className="flex items-center gap-1">
                    <input name={`metric_${m.label}`} type="number" step="0.1" className="w-full bg-transparent border-none outline-none text-sm font-bold" placeholder="未填" defaultValue={baseline?.results.find(r => r.metric === m.label)?.value} />
                    <span className="text-[10px] text-slate-300 font-bold">{m.unit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold shadow-xl active:scale-[0.98] transition-all">保存档案并进入首页</button>
        </form>
      </div>
    );
  };

  const renderGoalSetting = () => (
    <div className="p-6 pb-20 max-w-2xl mx-auto space-y-8 animate-in slide-in-from-right duration-500">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('USER_PROFILE')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold text-slate-800">设定目标</h2>
      </header>
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-50">
          <h3 className="text-sm font-bold text-blue-500 flex items-center gap-2 uppercase tracking-widest mb-6"><Target size={16} /> 选择您的核心目标</h3>
          <div className="space-y-8">
            {(Object.values(GoalType)).map((type) => (
              <div key={type} className="space-y-4 p-4 rounded-3xl bg-slate-50/50 border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600">
                    {type === GoalType.FAT_LOSS && <Flame size={20} />}
                    {type === GoalType.STRENGTH && <Dumbbell size={20} />}
                    {type === GoalType.ENDURANCE && <Timer size={20} />}
                    {type === GoalType.SPECIFIC_PERFORMANCE && <Trophy size={20} />}
                  </div>
                  <span className="font-bold text-slate-800">{type}</span>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">详细描述 (选填)</label>
                  <input
                    className="w-full bg-white border-none p-4 rounded-2xl text-sm outline-none focus:ring-1 focus:ring-blue-100"
                    placeholder={`例如: ${type === GoalType.FAT_LOSS ? '减掉 5kg 体重' : type === GoalType.STRENGTH ? '硬拉 200kg' : '完成马拉松'}`}
                    value={goalInputs[type]}
                    onChange={(e) => setGoalInputs({ ...goalInputs, [type]: e.target.value })}
                  />
                  <button onClick={() => handleSetGoalAndGenerate(type)} className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold shadow-lg active:scale-95 transition-all">生成计划 <ChevronRight size={18} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderPlanOverview = () => {
    if (!weekPlan) {
      return (
        <div className="p-6 space-y-6 animate-in fade-in duration-500 max-w-4xl mx-auto">
          <header className="flex items-center gap-4">
            <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
            <h2 className="text-xl font-bold text-slate-800">周期计划</h2>
          </header>
          <div className="bg-white p-16 rounded-[3rem] text-center border-2 border-dashed border-slate-100 flex flex-col items-center justify-center space-y-6">
            <Calendar size={48} className="text-blue-200" />
            <p className="text-slate-400 font-bold">尚未生成周期计划，请先设定目标。</p>
            <button onClick={() => setView('GOAL_SETTING')} className="bg-blue-600 text-white px-8 py-3 rounded-2xl font-bold">设定目标</button>
          </div>
        </div>
      );
    }
    return (
      <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
        <header className="flex items-center gap-4">
          <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
          <h2 className="text-xl font-bold text-slate-800">每周计划概览</h2>
        </header>

        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-50">
          <h3 className="text-lg font-bold text-slate-800 mb-2">本周目标</h3>
          <p className="text-slate-500 font-medium leading-relaxed">{weekPlan.weekGoal.focus}</p>
        </div>

        <div className="space-y-4">
          {weekPlan.days.map((day) => (
            <div
              key={day.dayIndex}
              onClick={() => handleFetchDayDetail(day.dayIndex)}
              className={`p-5 rounded-[2rem] border transition-all cursor-pointer active:scale-[0.98] bg-white border-slate-100 hover:border-blue-200`}
            >
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest">
                    Day {day.dayIndex}
                  </span>
                  <span className="text-sm font-black text-slate-800">{day.dayType}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-black tracking-widest">{day.estimatedMin} MIN</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed font-bold mb-3">{day.sessionGoal}</p>
              <div className="flex flex-wrap gap-2">
                {day.keyMovements.map((m, i) => (
                  <span key={i} className="text-[9px] bg-blue-50 text-blue-500 px-2 py-1 rounded-lg font-bold">{m}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderHub = () => {
    const today = new Date();
    const todayIndex = (today.getDay() === 0 ? 7 : today.getDay()); // 1-7, 7 is Sunday

    return (
      <div className="animate-in fade-in duration-700 pb-32">
        <div className="px-6 pt-10 pb-6">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">{getTimeGreeting()}</h1>
              <p className="text-slate-400 text-sm mt-1 font-medium">{weekPlan?.weekGoal.focus || goal?.globalStatement}</p>
            </div>
            <button onClick={() => setView('PROFILE')} className="p-2 bg-white rounded-full shadow-sm text-slate-400"><Settings size={20} /></button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/70 backdrop-blur rounded-[2rem] p-5 flex items-center shadow-sm border border-white/50">
              <div className="flex items-center gap-4">
                <div className="text-blue-500 text-4xl font-black">{today.getDate()}</div>
                <div>
                  <div className="text-slate-400 text-[10px] font-bold uppercase">{today.getMonth() + 1}月</div>
                  <div className="text-slate-600 font-bold text-sm">{["周日", "周一", "周二", "周三", "周四", "周五", "周六"][today.getDay()]}</div>
                </div>
              </div>
            </div>

            <div className="bg-blue-600 rounded-[2rem] p-5 flex flex-col justify-center shadow-lg shadow-blue-100">
              <div className="text-blue-100 text-[10px] font-bold uppercase tracking-widest mb-1">今日训练状态</div>
              <div className="flex items-baseline gap-1 text-white">
                <span className="text-xl font-black">{weekPlan?.days.find(d => d.dayIndex === todayIndex)?.dayType || '休息'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4">
          <div className="bg-white rounded-[2.5rem] p-6 shadow-sm border border-slate-50">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Layers size={16} className="text-blue-500" /> 基线能力画像
              </h3>
              {baseline?.riskFlags && baseline.riskFlags.length > 0 && (
                <div className="flex items-center gap-1 bg-red-50 text-red-500 px-3 py-1 rounded-full text-[10px] font-bold">
                  <AlertTriangle size={12} /> {baseline.riskFlags[0]}
                </div>
              )}
            </div>

            <div className="h-[200px] w-full mb-6">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <Radar
                    name="能力值"
                    dataKey="A"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.4}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <button onClick={handleEnterAsmtHub} className="w-full flex items-center justify-center gap-2 text-xs font-bold text-slate-400 py-2 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
              进入评估中心 (AI 深度分析) <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 grid grid-cols-3 gap-4">
          <GridTile icon={<GitBranch className="text-blue-500" />} label="目标拆解" onClick={() => setView('GOAL_DECOMP')} />
          <GridTile icon={<Calendar className="text-sky-400" />} label="周期计划" onClick={() => setView('PLAN_OVERVIEW')} />
          <GridTile icon={<History className="text-emerald-400" />} label="训练日志" onClick={() => setView('LOG_HISTORY')} />
          <GridTile icon={<BarChart3 className="text-indigo-400" />} label="复测报告" onClick={() => setView('MILESTONE_REVIEW')} />
          <GridTile icon={<Archive className="text-purple-400" />} label="周期归档" onClick={() => setView('CYCLE_ARCHIVE')} />
          <GridTile icon={<Zap className="text-orange-400" />} label="负荷风控" onClick={() => setView('LOAD_RISK')} />
        </div>

        <div className="px-6 py-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">今日训练任务</h2>
            <button className="text-blue-500 text-sm font-bold flex items-center gap-1" onClick={handleEnterQuiz}>
              <Lightbulb size={16} /> 每日小测
            </button>
          </div>

          {activeSession ? (
            <div className="bg-white rounded-[2rem] shadow-2xl shadow-slate-200/50 overflow-hidden border border-slate-100">
              <div className="bg-white p-5 border-b border-slate-50 flex justify-between items-center">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                  今日 AI 推荐内容: <span className="text-blue-600 font-black">{activeSession.title}</span>
                </h3>
                <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1">
                  <Zap size={10} /> 动态负荷建议已加载
                </div>
              </div>

              <div className="overflow-x-auto scrollbar-hide">
                <table className="w-full text-left min-w-[650px]">
                  <thead>
                    <tr className="bg-slate-50/50">
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">序号</th>
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">训练项目</th>
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 text-center">组数</th>
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">次数 / 时间</th>
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">休息</th>
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">执行要点</th>
                      <th className="px-4 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50">目的 / 原因</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {activeSession.exercises.map((ex, idx) => (
                      <tr key={idx} className="group hover:bg-blue-50/20 transition-all duration-300">
                        <td className="px-4 py-4 text-xs font-bold text-slate-400 group-hover:text-blue-500">{idx + 1}</td>
                        <td className="px-4 py-4 text-xs font-bold text-slate-800">{ex.name}</td>
                        <td className="px-4 py-4 text-xs font-bold text-slate-600 text-center">{ex.sets}</td>
                        <td className="px-4 py-4 text-xs font-bold text-slate-700 whitespace-nowrap">{ex.reps}</td>
                        <td className="px-4 py-4 text-xs font-bold text-slate-500 italic whitespace-nowrap">{ex.rest || '—'}</td>
                        <td className="px-4 py-4 text-[11px] leading-relaxed text-slate-600 font-medium max-w-[140px]">{ex.executionPoints}</td>
                        <td className="px-4 py-4 text-[11px] leading-relaxed text-slate-400 max-w-[160px] italic">{ex.purpose}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-6 bg-white border-t border-slate-50">
                <button onClick={() => setView('TODAY_WORKOUT')} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-bold shadow-xl shadow-blue-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                  <Dumbbell size={18} /> 进入详细记录
                </button>
              </div>
            </div>
          ) : weekPlan?.days.find(d => d.dayIndex === todayIndex) ? (
            <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-blue-600 text-white rounded-md text-[10px] font-bold">TODAY</span>
                  <span className="text-sm font-black text-slate-700">{weekPlan.days.find(d => d.dayIndex === todayIndex)?.dayType}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-black tracking-widest">{weekPlan.days.find(d => d.dayIndex === todayIndex)?.estimatedMin} MIN</span>
              </div>
              <p className="text-sm text-slate-600 font-bold leading-relaxed">{weekPlan.days.find(d => d.dayIndex === todayIndex)?.sessionGoal}</p>
              <button
                onClick={() => handleFetchDayDetail(todayIndex)}
                className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                获取今日训练详情 <ChevronRight size={18} />
              </button>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-[2rem] text-center border-2 border-dashed border-slate-100 text-slate-400 font-bold flex flex-col items-center gap-4">
              <Activity size={32} className="opacity-20" />
              {weekPlan ? "今日任务已完成" : "尚未设定目标，暂无训练任务"}
            </div>
          )}
        </div>

        <BottomNav currentView="HUB" setView={setView} />
      </div>
    );
  };

  const renderGoalDecomposition = () => {
    const activeStages = plan?.stages;
    if (!activeStages) {
      return (
        <div className="p-6 space-y-6 animate-in fade-in duration-500 max-w-4xl mx-auto">
          <header className="flex items-center gap-4">
            <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
            <h2 className="text-xl font-bold text-slate-800">目标路径拆解</h2>
          </header>
          <div className="bg-white p-16 rounded-[3rem] text-center border-2 border-dashed border-slate-100 flex flex-col items-center justify-center space-y-6">
            <GitBranch size={48} className="text-blue-200" />
            <p className="text-slate-400 font-bold">尚未进行目标路径拆解，请先设定目标。</p>
            <button onClick={() => setView('GOAL_SETTING')} className="bg-blue-600 text-white px-8 py-3 rounded-2xl font-bold">设定目标</button>
          </div>
        </div>
      );
    }

    return (
      <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
        <header className="flex items-center gap-4">
          <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
          <h2 className="text-xl font-bold text-slate-800">目标路径拆解</h2>
        </header>

        <div className="bg-blue-600 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 space-y-2">
            <h3 className="text-lg font-bold">长期愿景</h3>
            <p className="text-blue-50/90 font-medium">{goal?.globalStatement}</p>
          </div>
          <Target size={120} className="absolute right-[-5%] bottom-[-5%] opacity-10" />
        </div>

        <div className="space-y-6">
          {activeStages.map((stage, idx) => (
            <div key={idx} className={`bg-white p-6 rounded-[2rem] shadow-sm border relative overflow-hidden ${idx === plan?.currentStageIndex ? 'border-blue-200 ring-1 ring-blue-100' : 'border-slate-50'}`}>
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shrink-0 ${idx === plan?.currentStageIndex ? 'bg-blue-600 text-white' : 'bg-slate-900 text-white'}`}>S{stage.index || idx + 1}</div>
                <div className="space-y-3 flex-1">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="font-bold text-slate-800">{stage.name}</h4>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{stage.durationWeeks} WEEKS</span>
                    </div>
                    <p className="text-xs text-blue-500 font-bold">{stage.focus}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-2xl space-y-2">
                    <p className="text-[10px] font-black text-slate-400 uppercase">阶段目标 (Expected Delta)</p>
                    <p className="text-xs text-slate-600 font-medium leading-relaxed">{stage.expectedDelta}</p>
                    <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100 mt-2">
                      {stage.coreMovements.slice(0, 3).map((m, i) => (
                        <span key={i} className="text-[9px] bg-white text-slate-400 px-2 py-0.5 rounded-md border border-slate-100">{m}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {idx === plan?.currentStageIndex && <div className="absolute top-4 right-4 bg-blue-100 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">当前阶段</div>}
            </div>
          ))}
        </div>

        <button onClick={() => setView('HUB')} className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-bold text-lg shadow-xl active:scale-95 transition-all">确认路径并返回</button>
      </div>
    );
  };

  const renderAsmtHub = () => (
    <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold text-slate-800">评估分析中心</h2>
      </header>

      <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-50 space-y-8">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 uppercase tracking-widest"><BarChart3 size={16} className="text-blue-500" /> 基线能力分布</h3>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} />
              <Radar name="基线水平" dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-6">
        {isAsmtAnalyzing ? (
          <div className="bg-white p-12 rounded-[2.5rem] flex flex-col items-center gap-4 shadow-sm">
            <Loader2 size={32} className="text-blue-500 animate-spin" />
            <p className="text-sm font-bold text-slate-400">运动科学家正在深度分析您的数据...</p>
          </div>
        ) : asmtAnalysis ? (
          <>
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border-l-4 border-l-blue-500">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4"><Microscope size={18} className="text-blue-500" /> 当前运动素质评估 (Status)</h4>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">{asmtAnalysis.status}</p>
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border-l-4 border-l-red-500">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4"><Stethoscope size={18} className="text-red-500" /> 潜在医学风险 (Risk Assessment)</h4>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">{asmtAnalysis.riskAssessment}</p>
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border-l-4 border-l-amber-500">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4"><Crosshair size={18} className="text-amber-500" /> 目标达成难度 (Rationality)</h4>
              <p className="text-sm text-slate-600 leading-relaxed font-medium">{asmtAnalysis.goalRationality}</p>
            </div>
            <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
              <div className="relative z-10">
                <h4 className="text-sm font-bold opacity-60 flex items-center gap-2 mb-4 uppercase tracking-widest"><Zap size={18} className="text-amber-400" /> 科学建议 (Scientific Advice)</h4>
                <p className="text-sm text-blue-50/80 leading-relaxed font-medium">{asmtAnalysis.scientificAdvice}</p>
              </div>
              <Activity size={120} className="absolute right-[-5%] bottom-[-5%] opacity-5 text-blue-500" />
            </div>
          </>
        ) : (
          <div className="bg-white p-12 rounded-[2.5rem] text-center text-slate-400 font-bold border-2 border-dashed border-slate-100">
            暂无分析数据，请检查网络后重试。
          </div>
        )}
      </div>
    </div>
  );

  const renderTodayWorkout = () => {
    if (!activeSession) return null;
    return (
      <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
            <h2 className="text-xl font-bold text-slate-800">{activeSession.title}</h2>
          </div>
          <div className="text-xs font-black text-blue-500 bg-blue-50 px-3 py-1.5 rounded-full uppercase tracking-widest">记录模式</div>
        </header>

        <div className="space-y-4">
          {activeSession.exercises.map((ex, idx) => (
            <div key={idx} className={`bg-white p-6 rounded-[2rem] shadow-sm border transition-all ${ex.isCompleted ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-50'}`}>
              <div className="flex justify-between items-start mb-6">
                <div className="flex-1">
                  <div className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">动作 {idx + 1}</div>
                  <h3 className="text-lg font-bold text-slate-800">{ex.name}</h3>
                  <div className="text-[10px] font-bold text-slate-400 mt-1">计划: {ex.sets}组 × {ex.reps}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleFetchExplanation(ex)} title="AI解析" className="p-2 bg-blue-50 text-blue-500 rounded-xl"><BrainCircuit size={18} /></button>
                  <button onClick={() => handleLogExercise(idx, 'isCompleted', !ex.isCompleted)} className={`p-2 rounded-xl transition-colors ${ex.isCompleted ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-300'}`}>
                    <CheckCircle2 size={18} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">实际组数</label>
                  <input
                    type="number"
                    className="w-full bg-slate-50 border-none p-3 rounded-xl text-sm font-black outline-none focus:ring-1 focus:ring-blue-100"
                    placeholder={ex.sets.toString()}
                    value={ex.actualSets || ''}
                    onChange={(e) => handleLogExercise(idx, 'actualSets', Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">实际次数</label>
                  <input
                    className="w-full bg-slate-50 border-none p-3 rounded-xl text-sm font-black outline-none focus:ring-1 focus:ring-blue-100"
                    placeholder={ex.reps}
                    value={ex.actualReps || ''}
                    onChange={(e) => handleLogExercise(idx, 'actualReps', e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">负重</label>
                  <input
                    className="w-full bg-slate-50 border-none p-3 rounded-xl text-sm font-black outline-none focus:ring-1 focus:ring-blue-100"
                    placeholder="kg"
                    value={ex.actualWeight || ''}
                    onChange={(e) => handleLogExercise(idx, 'actualWeight', e.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="fixed bottom-0 left-0 right-0 p-6 bg-white/80 backdrop-blur-md border-t border-slate-100 z-30">
          <button onClick={submitTrainingSession} className="w-full max-w-4xl mx-auto bg-slate-900 text-white py-5 rounded-[2rem] font-bold text-lg shadow-xl shadow-slate-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
            <Save size={20} /> 完成记录并生成 AI 总结
          </button>
        </div>

        {explanation && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-md" onClick={() => setExplanation(null)}>
            <div className="bg-white p-8 rounded-[2.5rem] max-w-sm shadow-2xl animate-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6"><BrainCircuit size={24} /></div>
              <h4 className="font-bold text-slate-800 text-lg mb-4">AI 生物力学解析</h4>
              <p className="text-sm text-slate-600 leading-relaxed mb-8">{explanation}</p>
              <button onClick={() => setExplanation(null)} className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold">确认</button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderLogSummary = () => {
    if (!activeSession) return null;
    return (
      <div className="p-6 pb-24 space-y-8 animate-in zoom-in duration-500 max-w-4xl mx-auto">
        <header className="flex items-center gap-4">
          <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
          <h2 className="text-xl font-bold text-slate-800">训练总结与 AI 建议</h2>
        </header>

        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-50 text-center space-y-6">
          <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner"><CheckCircle2 size={40} /></div>
          <div>
            <h3 className="text-2xl font-black text-slate-800 mb-1">训练已达成！</h3>
            <p className="text-slate-400 text-sm font-medium">数据已同步至周期数据库 {activeSession.date}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-50 p-6 rounded-[2.5rem]">
              <div className="text-[10px] font-black text-slate-400 uppercase mb-2">完成率</div>
              <div className="text-3xl font-black text-emerald-500">{activeSession.completionRate}%</div>
            </div>
            <div className="bg-slate-50 p-6 rounded-[2.5rem]">
              <div className="text-[10px] font-black text-slate-400 uppercase mb-2">目标 GCS</div>
              <div className="text-3xl font-black text-blue-500">{activeSession.gcsContribution || '+0.0%'}</div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border-l-4 border-l-blue-500">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4"><Zap size={18} className="text-blue-500" /> 训练质量反馈</h4>
            <p className="text-sm text-slate-600 leading-relaxed font-medium">{activeSession.notes}</p>
          </div>

          <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
            <div className="relative z-10">
              <h4 className="text-sm font-bold opacity-60 flex items-center gap-2 mb-4 uppercase tracking-widest"><TrendingUp size={18} className="text-amber-400" /> 微调建议 (Plan Patch)</h4>
              <p className="text-sm text-blue-50/80 leading-relaxed font-medium">{activeSession.microAdjustment}</p>
            </div>
            <ShieldCheck size={120} className="absolute right-[-5%] bottom-[-5%] opacity-5 text-blue-500" />
          </div>
        </div>

        <button onClick={() => setView('HUB')} className="w-full bg-blue-600 text-white py-5 rounded-[2.5rem] font-bold text-lg shadow-xl shadow-blue-200 active:scale-95 transition-all">返回控制台</button>
      </div>
    );
  };

  const renderDailyQuiz = () => {
    if (!quizzes) return null;
    if (isQuizFinished) {
      return (
        <div className="p-6 pb-24 max-w-2xl mx-auto space-y-8 animate-in zoom-in duration-500 text-center">
          <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-50 space-y-6">
            <div className="w-24 h-24 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto shadow-inner"><Award size={48} /></div>
            <h3 className="text-3xl font-black text-slate-800">答题完成！</h3>
            <div className="text-6xl font-black text-blue-600">{quizScore} / {quizzes.length}</div>
            <button onClick={() => setView('HUB')} className="w-full bg-slate-900 text-white py-5 rounded-[2.5rem] font-bold text-lg shadow-xl active:scale-95 transition-all">返回首页</button>
          </div>
        </div>
      );
    }
    const currentQuiz = quizzes[currentQuizIndex];
    return (
      <div className="p-6 pb-24 max-w-2xl mx-auto space-y-8 animate-in slide-in-from-right duration-500">
        <header className="flex items-center justify-between">
          <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
          <div className="text-xs font-black text-blue-500 bg-blue-50 px-3 py-1.5 rounded-full uppercase tracking-widest">Question {currentQuizIndex + 1}</div>
        </header>
        <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-50 space-y-8">
          <h3 className="text-lg font-bold text-slate-800 leading-relaxed">{currentQuiz.question}</h3>
          <div className="space-y-3">
            {currentQuiz.options.map((option, idx) => (
              <button
                key={idx}
                disabled={isQuizSubmitted}
                onClick={() => setSelectedQuizOption(idx)}
                className={`w-full text-left p-5 rounded-[2rem] font-bold text-sm transition-all border-2 flex items-center ${selectedQuizOption === idx ? (isQuizSubmitted ? (idx === currentQuiz.answer ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-red-50 border-red-500 text-red-700') : 'bg-blue-50 border-blue-500 text-blue-700') : 'bg-slate-50 border-transparent text-slate-600 hover:border-slate-200'}`}
              >
                <span className="inline-flex w-8 h-8 rounded-full bg-white border border-inherit items-center justify-center mr-4 shrink-0 shadow-sm">{String.fromCharCode(65 + idx)}</span>
                <span className="flex-1">{option}</span>
              </button>
            ))}
          </div>
          {!isQuizSubmitted ? (
            <button disabled={selectedQuizOption === null} onClick={submitQuizAnswer} className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-bold text-lg disabled:opacity-30 active:scale-95 transition-all">提交答案</button>
          ) : (
            <div className="bg-blue-50/50 p-6 rounded-[2rem] border border-blue-100 animate-in fade-in zoom-in duration-500">
              <p className="text-sm text-slate-600 leading-relaxed mb-6 italic">{currentQuiz.explanation}</p>
              <button onClick={handleNextQuiz} className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2">{currentQuizIndex < quizzes.length - 1 ? "下一题" : "查看结果"} <ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      </div>
    );
  };

  /** 渲染训练历史记录页面 */
  const renderLogHistory = () => {
    const completedSessions = plan?.sessions.filter(s => s.status === 'completed') || [];

    return (
      <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
            <h2 className="text-xl font-bold text-slate-800">训练历史记录</h2>
          </div>
          <button onClick={handleAddCustomSession} className="flex items-center gap-2 text-xs font-bold text-blue-500 bg-blue-50 px-4 py-2 rounded-full">
            <Plus size={14} /> 手动录入
          </button>
        </header>

        <div className="space-y-4">
          {completedSessions.length > 0 ? (
            completedSessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((s) => (
              <div key={s.id} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-50 space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-slate-800">{s.title}</h4>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{s.date}</p>
                  </div>
                  <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-bold">
                    完成率: {s.completionRate}%
                  </div>
                </div>
                {s.notes && (
                  <div className="bg-slate-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1">AI 总结</p>
                    <p className="text-xs text-slate-600 leading-relaxed italic">{s.notes}</p>
                  </div>
                )}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-blue-500">
                    <Target size={12} /> GCS: {s.gcsContribution || '+0.0%'}
                  </div>
                  <button onClick={() => { setActiveSession(s); setView('LOG_SUMMARY'); }} className="text-[10px] font-bold text-slate-400 underline decoration-slate-200">查看详情</button>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white p-12 rounded-[2.5rem] text-center text-slate-400 font-bold border-2 border-dashed border-slate-100 flex flex-col items-center gap-4">
              <History size={32} className="opacity-20" />
              暂无已完成的训练记录
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCustomSession = () => (
    <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('LOG_HISTORY')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold text-slate-800">录入个人训练方案</h2>
      </header>

      <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-xl mb-8 relative overflow-hidden border border-white/10">
        <div className="relative z-10 space-y-2">
          <h3 className="text-lg font-bold tracking-tight">手动填报模式</h3>
          <p className="text-xs text-blue-100/80 leading-relaxed">填入您今日的训练项目。App 将基于此记录实际剂量，并由 AI 给出专业总结与微调建议。</p>
        </div>
        <FileText size={100} className="absolute right-[-5%] bottom-[-5%] opacity-10 text-blue-500" />
      </div>

      <div className="space-y-4">
        {activeSession?.exercises.map((ex, idx) => (
          <div key={idx} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-50 space-y-4 transition-all hover:shadow-md">
            <div className="text-[10px] font-black text-blue-500 uppercase tracking-widest flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[8px]">{idx + 1}</div>
              动作项录入
            </div>
            <div className="space-y-4">
              <input
                className="w-full bg-slate-50 border-none p-4 rounded-xl text-sm font-bold outline-none focus:ring-1 focus:ring-blue-100"
                placeholder="动作名称 (如: 杠铃卧推)"
                value={ex.name.startsWith(`${idx + 1}. `) ? ex.name.substring(3) : ex.name}
                onChange={(e) => handleLogExercise(idx, 'name', `${idx + 1}. ${e.target.value}`)}
              />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">计划组数</label>
                  <input
                    type="number"
                    className="w-full bg-slate-50 border-none p-3 rounded-xl text-sm font-bold outline-none focus:ring-1 focus:ring-blue-100"
                    placeholder="4"
                    onChange={(e) => handleLogExercise(idx, 'sets', Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase ml-1">计划负荷</label>
                  <input
                    className="w-full bg-slate-50 border-none p-3 rounded-xl text-sm font-bold outline-none focus:ring-1 focus:ring-blue-100"
                    placeholder="12 reps"
                    onChange={(e) => handleLogExercise(idx, 'reps', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-6 bg-white/80 backdrop-blur-md border-t border-slate-100 z-30">
        <button onClick={handleSaveCustomSession} className="w-full max-w-4xl mx-auto bg-blue-600 text-white py-5 rounded-[2.5rem] font-bold text-lg shadow-xl shadow-blue-100 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
          <CheckCircle2 size={20} /> 保存并开始执行记录
        </button>
      </div>
    </div>
  );

  const renderHelpGuide = () => (
    <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4"><button onClick={() => setView('PROFILE')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button><h2 className="text-xl font-bold text-slate-800">测试方法帮助</h2></header>
      <div className="space-y-8">
        <HelpSection
          index="1"
          title="平板支撑时长"
          purpose="核心耐力与躯干稳定（抗伸展）能力。"
          steps={["前臂撑地，肘在肩正下方。", "身体成一直线（头-肩-髋-踝），腹部收紧、臀部夹紧。", "开始计时；保持正常呼吸。", "姿势失真时立即停止计时。"]}
          rules="做 1次；记录到 1秒。"
          stopCondition="腰明显塌陷/臀明显抬高持续>2秒；膝盖触地；肩/肘明显移动借力。"
          errors="塌腰硬扛；憋气；耸肩导致肩不适。"
        />
        <HelpSection
          index="2"
          title="髋关节灵活性 (0–10)"
          purpose="评估髋内/外旋活动度与左右差异（影响深蹲、跑跳、变向）。"
          steps={["坐“90/90”：前腿外旋、后腿内旋，两膝均约90°。", "躯干尽量直立，骨盆不明显歪斜。", "分别测每侧：髋外旋角（ER）+髋内旋角（IR）。", "左右各测1次（可各2次取最好）。"]}
          rules="先算每侧 总旋转角 = IR + ER，再换算0–10分；最后取左右平均（四舍五入）。"
          stopCondition="出现疼痛、卡锁感、麻木即停止。"
          errors="骨盆旋转偷角度；躯干前倾；用手强压。"
        />
        <HelpSection
          index="3"
          title="深蹲 1RM (估算)"
          purpose="下肢最大力量水平（训练强度制定依据）。"
          steps={["热身：空杠8–10次；50%×5；70%×3；80%×1–2。", "选能做 3–8次接近力竭 的重量（保留0–1次余力）。", "做1组并记录：重量(kg)×次数(reps)。", "公式：Epley: 1RM = 重量 × (1 + reps/30); Brzycki: 1RM = 重量 × 36 / (37 - reps)"]}
          rules="记录“估算1RM kg + reps + 公式 + 深度标准（平行/全蹲）”。"
          stopCondition="动作明显变形、塌腰、膝内扣无法纠正、疼痛即停止。"
          errors="深度不一致；次数做到崩坏；未设安全销。"
        />
        <HelpSection
          index="4"
          title="卧推 1RM (估算)"
          purpose="上肢推举最大力量水平。"
          steps={["渐进热身（同深蹲逻辑）。", "选择能做 3–8次接近力竭 的重量。", "记录重量×次数，套用同一估算公式。"]}
          rules="记录“估算1RM kg + reps + 公式”。"
          stopCondition="杠路径失控、肩部疼痛、无保护且出现风险即停止。"
          errors="胸口反弹；臀抬离凳；无保护强行力竭。"
        />
        <HelpSection
          index="5"
          title="硬拉 1RM (估算)"
          purpose="后链最大力量（髋伸展能力、力量基础）。"
          steps={["渐进热身（同深蹲逻辑）。", "选能做 3–6次接近力竭 的重量。", "记录重量×次数，套用同一估算公式。"]}
          rules="记录“估算1RM kg + reps + 公式 + 风格（传统/相扑）”。"
          stopCondition="圆背明显、动作失控、疼痛即停止。"
          errors="杠离身太远；耸肩借力；急躁拉起导致变形。"
        />
        <HelpSection
          index="6"
          title="纵跳高度"
          purpose="下肢爆发力与弹跳能力（篮球/田径/综合体能）。"
          steps={["站立摸高：单手尽力上伸触墙做标记，记为H1。", "原地纵跳（摆臂CMJ）：最高点触墙做标记，记为H2。", "做3次，取最好一次。"]}
          rules="纵跳高度 = H2 - H1（cm）。"
          stopCondition="落地不稳、踝/膝疼痛即停止。"
          errors="起跳前垫步；摸高时脚跟抬起；触点不清。"
        />
        <HelpSection
          index="7"
          title="5-10-5 灵敏度测试 (Pro Agility)"
          purpose="制动-变向-再加速能力与左右差异。"
          steps={["中线准备，听口令开始。", "冲到一侧触线 → 折返冲到另一侧触线 → 折返冲回中线冲过终点。", "左先/右先各做2次。"]}
          rules="记录到 0.01s；记录“左先最好/右先最好”，可取两者最好作为总成绩。"
          stopCondition="变向打滑、疼痛、头晕即停止。"
          errors="未触线；路线缩短；提前转髋不规范。"
        />
        <HelpSection
          index="8"
          title="10m/20m 冲刺"
          purpose="短距离加速能力（起跑与速度）。"
          steps={["前脚脚尖在起跑线后沿，身体微前倾。", "听口令全力冲刺，通过10m与20m点不减速。", "做3次，每次间隔2–4分钟。"]}
          rules="10m与20m分别记录到 0.01s；取最好一次或3次平均。"
          stopCondition="拉伤风险、疼痛、头晕即停止。"
          errors="抢跑；过10m就减速；地面湿滑滑步。"
        />
      </div>
    </div>
  );

  const renderPlaceholder = (title: string, backView: ViewState = 'HUB') => (
    <div className="p-6 space-y-6 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4"><button onClick={() => setView(backView)} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button><h2 className="text-xl font-bold text-slate-800">{title}</h2></header>
      <div className="bg-white p-16 rounded-[3rem] text-center border-2 border-dashed border-slate-100 flex flex-col items-center justify-center space-y-6">
        <Activity size={48} className="text-blue-500 animate-pulse" />
        <p className="text-slate-800 font-bold">该模块根据 PRD 正在同步开发中...</p>
      </div>
    </div>
  );

  const renderLoadRisk = () => (
    <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold text-slate-800">负荷风控中心</h2>
      </header>

      <div className={`p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden ${loadMetrics.status === 'red' ? 'bg-red-500' : loadMetrics.status === 'yellow' ? 'bg-amber-500' : 'bg-emerald-500'}`}>
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest opacity-80">
            <ShieldAlert size={16} /> 当前状态: {loadMetrics.status === 'red' ? '高风险' : loadMetrics.status === 'yellow' ? '中风险' : '稳健'}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-black">ACWR {loadMetrics.acwr.toFixed(2)}</span>
          </div>
          <p className="text-sm font-medium opacity-90 leading-relaxed">{loadMetrics.reason || '负荷增长平稳，核心动作家族完成度良好。'}</p>
        </div>
        <Zap size={140} className="absolute right-[-5%] bottom-[-5%] opacity-10" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-6 rounded-[2rem] shadow-sm space-y-2">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">本周总负荷</p>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-black text-slate-800">{loadMetrics.weeklyLoad}</span>
            <span className="text-[10px] text-slate-400 font-bold">RPE·min</span>
          </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] shadow-sm space-y-2">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">负荷周增幅</p>
          <div className="flex items-baseline gap-1">
            <span className={`text-2xl font-black ${loadMetrics.weeklyIncrease > 15 ? 'text-red-500' : 'text-emerald-500'}`}>{loadMetrics.weeklyIncrease}%</span>
            <span className="text-[10px] text-slate-400 font-bold">{loadMetrics.weeklyIncrease > 0 ? '↑' : '↓'}</span>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-[2rem] shadow-sm space-y-6">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Activity size={16} className="text-blue-500" /> 规则引擎建议 (Continuity Guard)</h3>
        <div className="space-y-4">
          <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl">
            <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
            <div className="flex-1">
              <p className="text-xs font-bold text-slate-700">连续性校验通过</p>
              <p className="text-[10px] text-slate-400">核心动作 MEF (最小有效频率) 覆盖达标</p>
            </div>
          </div>
          <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border-l-4 border-amber-400">
            <div className="w-2 h-2 rounded-full bg-amber-500"></div>
            <div className="flex-1">
              <p className="text-xs font-bold text-slate-700">预防性 Plan Patch 已生成</p>
              <p className="text-[10px] text-slate-400">检测到疼痛评分上升，明日深蹲强度建议下调 10%</p>
            </div>
          </div>
        </div>
      </div>

      <button onClick={() => setView('HUB')} className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-bold text-lg shadow-xl active:scale-95 transition-all">返回控制台</button>
    </div>
  );

  const renderCycleArchive = () => (
    <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold text-slate-800">两周周期归档</h2>
      </header>

      <div className="bg-white p-8 rounded-[3rem] shadow-sm text-center border-2 border-dashed border-slate-100 flex flex-col items-center justify-center space-y-6 min-h-[400px]">
        <Archive size={64} className="text-slate-200" />
        <div className="space-y-2">
          <p className="text-lg font-bold text-slate-800">当前周期 (Stage {(plan?.currentStageIndex || 0) + 1}) 尚未结束</p>
          <p className="text-sm text-slate-400 max-w-[240px] mx-auto">每完成两周训练且日志记录完整后，系统将自动汇总成归档报告并驱动阶段进化。</p>
        </div>
        <div className="w-full max-w-[200px] h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-500 w-[65%]"></div>
        </div>
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">已完成 9 / 14 天</p>
      </div>

      <button onClick={() => setView('HUB')} className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-bold text-lg shadow-xl active:scale-95 transition-all">返回控制台</button>
    </div>
  );

  const renderMilestoneReview = () => (
    <div className="p-6 pb-24 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('HUB')} className="p-2 bg-white rounded-full text-slate-400 shadow-sm"><ArrowLeft size={20} /></button>
        <h2 className="text-xl font-bold text-slate-800">复测进度报告</h2>
      </header>

      <div className="bg-white p-6 rounded-[2.5rem] shadow-sm space-y-6">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><BarChart3 size={16} className="text-indigo-500" /> 复测对比 (Baseline vs Now)</h3>
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">每 4 周更新</span>
        </div>

        <div className="space-y-4">
          {[
            { metric: '深蹲 1RM', baseline: 100, current: 115, unit: 'kg' },
            { metric: '纵跳高度', baseline: 45, current: 48, unit: 'cm' },
            { metric: '体脂率', baseline: 20.4, current: 18.2, unit: '%' },
          ].map((item, i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-600">{item.metric}</span>
                <span className="text-indigo-600">+{((item.current - item.baseline) / item.baseline * 100).toFixed(1)}%</span>
              </div>
              <div className="relative h-6 bg-slate-50 rounded-lg overflow-hidden flex items-center px-3">
                <div className="absolute left-0 h-full bg-indigo-50" style={{ width: '100%' }}></div>
                <div className="absolute left-0 h-full bg-indigo-500 opacity-20" style={{ width: `${(item.current / (item.baseline * 1.5)) * 100}%` }}></div>
                <div className="relative z-10 flex justify-between w-full text-[10px] font-black italic">
                  <span className="text-slate-400">START: {item.baseline}{item.unit}</span>
                  <span className="text-indigo-600">NOW: {item.current}{item.unit}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-indigo-600 p-8 rounded-[2.5rem] text-white shadow-xl space-y-4">
        <h3 className="text-sm font-bold flex items-center gap-2"><CheckCircle2 size={16} /> AI 进化决策建议</h3>
        <p className="text-xs font-medium text-indigo-100 leading-relaxed">基于上一阶段复测数据，您的下肢爆发力进入“快速成长期”。建议后续 Stage 4 将训练重点从容量积累转向强度峰值挑战，同步更新 Ability Map 的维度权重。</p>
        <div className="pt-4 border-t border-indigo-500/30 flex justify-between items-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-indigo-200">Ability Map v1.2</span>
          <button className="bg-white text-indigo-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest">同步更新计划</button>
        </div>
      </div>

      <button onClick={() => setView('HUB')} className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-bold text-lg shadow-xl active:scale-95 transition-all">确认并返回</button>
    </div>
  );

  const renderDiscovery = () => (
    <div className="animate-in fade-in duration-700 pb-32 max-w-4xl mx-auto">
      <div className="px-6 pt-10 pb-6 flex justify-between items-center">
        <h1 className="text-3xl font-bold text-slate-900">发现</h1>
        <button onClick={() => setIsCreatingPost(true)} className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg active:scale-95 transition-all"><Plus size={20} /></button>
      </div>
      <div className="px-6 space-y-6">
        {posts.map(post => (
          <div key={post.id} className="bg-white rounded-[2rem] shadow-sm border border-slate-50 overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3"><div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-400"><User size={20} /></div><div><h4 className="font-bold text-slate-800 text-sm">{post.userName}</h4><p className="text-[10px] text-slate-400 font-medium">{post.timestamp}</p></div></div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{post.content}</p>
              {post.planTitle && (
                <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl flex items-center gap-3">
                  <div className="p-2 bg-blue-600 text-white rounded-xl"><Target size={16} /></div>
                  <h5 className="font-bold text-slate-800 text-sm">{post.planTitle}</h5>
                </div>
              )}
              <div className="flex items-center gap-6 pt-2">
                <button className="flex items-center gap-2 text-slate-400 text-xs font-bold"><Heart size={18} /> {post.likes}</button>
                <button className="flex items-center gap-2 text-slate-400 text-xs font-bold"><MessageSquare size={18} /> {post.comments}</button>
                <button className="flex items-center gap-2 text-slate-400 text-xs font-bold"><Share2 size={18} /> 分享</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {isCreatingPost && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-slate-900/40 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-t-[3rem] sm:rounded-[3rem] p-8 space-y-6 shadow-2xl">
            <div className="flex justify-between items-center"><h3 className="text-xl font-bold text-slate-800">分享动态</h3><button onClick={() => setIsCreatingPost(false)} className="p-2 bg-slate-50 rounded-full text-slate-400"><ArrowLeft size={20} className="rotate-90 sm:rotate-0" /></button></div>
            <textarea autoFocus value={newPostContent} onChange={(e) => setNewPostContent(e.target.value)} placeholder="分享训练心得..." className="w-full bg-slate-50 border-none p-6 rounded-3xl outline-none focus:ring-2 focus:ring-blue-100 min-h-[150px] text-sm resize-none" />
            <button onClick={() => {
              if (!newPostContent.trim()) return;
              const newPost: SharePost = { id: Date.now().toString(), userName: user.name || '勇士', content: newPostContent, planTitle: goal?.globalStatement, timestamp: '刚刚', likes: 0, comments: 0 };
              setPosts([newPost, ...posts]);
              setNewPostContent('');
              setIsCreatingPost(false);
            }} disabled={!newPostContent.trim()} className="w-full bg-blue-600 text-white py-5 rounded-[2rem] font-bold text-lg disabled:opacity-30 flex items-center justify-center gap-2">发布</button>
          </div>
        </div>
      )}
      <BottomNav currentView="DISCOVERY" setView={setView} />
    </div>
  );

  const renderProfile = () => (
    <div className="p-6 pb-32 space-y-8 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto">
      <header className="flex justify-between items-center"><h1 className="text-3xl font-bold text-slate-900">我的</h1><button onClick={() => { if (confirm("重置系统？")) { localStorage.clear(); window.location.reload(); } }} className="p-2 bg-white rounded-full shadow-sm text-slate-400"><Settings size={20} /></button></header>
      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-50 flex items-center gap-6"><div className="w-20 h-20 bg-blue-100 rounded-[2rem] flex items-center justify-center text-blue-500"><User size={40} /></div><div><h2 className="text-2xl font-black text-slate-800">{user.name || '勇士'}</h2><p className="text-slate-400 font-medium text-sm flex items-center gap-2"><Trophy size={14} className="text-amber-400" />{user.experienceLevel}级 · {user.age}岁</p></div></div>
      <div className="space-y-4">
        <ProfileListItem icon={<Edit3 />} label="编辑个人档案与约束" onClick={() => setView('USER_PROFILE')} />
        <ProfileListItem icon={<BookOpen />} label="使用帮助 (测试方法)" onClick={() => setView('HELP_GUIDE')} />
        <ProfileListItem icon={<ClipboardList />} label="历史评估报告" onClick={handleEnterAsmtHub} />
        <ProfileListItem icon={<History />} label="训练历史记录" onClick={() => setView('LOG_HISTORY')} />
      </div>
      <BottomNav currentView="PROFILE" setView={setView} />
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto min-h-screen">
      <div className="relative z-10">
        {view === 'ONBOARD' && renderOnboarding()}
        {view === 'USER_PROFILE' && renderUserProfile()}
        {view === 'GOAL_SETTING' && renderGoalSetting()}
        {view === 'HUB' && renderHub()}
        {view === 'GOAL_DECOMP' && renderGoalDecomposition()}
        {view === 'TODAY_WORKOUT' && renderTodayWorkout()}
        {view === 'LOG_SESSION' && renderTodayWorkout()}
        {view === 'LOG_SUMMARY' && renderLogSummary()}
        {view === 'ASMT_HUB' && renderAsmtHub()}
        {view === 'DISCOVERY' && renderDiscovery()}
        {view === 'PROFILE' && renderProfile()}
        {view === 'HELP_GUIDE' && renderHelpGuide()}
        {view === 'DAILY_QUIZ' && renderDailyQuiz()}
        {view === 'LOG_HISTORY' && renderLogHistory()}
        {view === 'CUSTOM_SESSION' && renderCustomSession()}

        {/* Placeholders */}
        {view === 'PLAN_OVERVIEW' && renderPlanOverview()}
        {view === 'MILESTONE_REVIEW' && renderMilestoneReview()}
        {view === 'CYCLE_ARCHIVE' && renderCycleArchive()}
        {view === 'LOAD_RISK' && renderLoadRisk()}
        {view === 'ABILITY_MAP' && renderPlaceholder('能力映射画像')}
      </div>
      {isLoading && <LoadingOverlay message="AI 正在同步周期 data..." />}
    </div>
  );
};

// --- Sub-Components ---

const BottomNav: React.FC<{ currentView: ViewState; setView: (v: ViewState) => void }> = ({ currentView, setView }) => (
  <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl px-10 py-5 border-t border-slate-100 flex justify-between items-center z-40 max-w-4xl mx-auto">
    <NavBtn icon={<Home />} label="首页" active={currentView === 'HUB'} onClick={() => setView('HUB')} />
    <NavBtn icon={<Compass />} label="发现" active={currentView === 'DISCOVERY'} onClick={() => setView('DISCOVERY')} />
    <NavBtn icon={<User />} label="我的" active={currentView === 'PROFILE'} onClick={() => setView('PROFILE')} />
  </div>
);

const NavBtn: React.FC<{ icon: React.ReactNode; label: string; active?: boolean; onClick?: () => void }> = ({ icon, label, active, onClick }) => (
  <button onClick={onClick} className={`flex flex-col items-center gap-1.5 transition-all duration-300 ${active ? 'text-blue-600 scale-110 font-bold' : 'text-slate-300'}`}>
    {React.cloneElement(icon as React.ReactElement<any>, { size: 24 })}
    <span className="text-[10px] tracking-tight">{label}</span>
  </button>
);

const GridTile: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button onClick={onClick} className="bg-white p-5 rounded-[2.5rem] flex flex-col items-center justify-center gap-3 shadow-sm border border-slate-50 aspect-square hover:bg-slate-50 transition-colors group">
    <div className="p-3 bg-slate-50 rounded-2xl group-hover:bg-white transition-colors">{icon}</div>
    <span className="text-[11px] font-bold text-slate-500">{label}</span>
  </button>
);

const ProfileListItem: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button onClick={onClick} className="w-full bg-white p-6 rounded-[2rem] flex items-center justify-between border border-slate-50 shadow-sm active:bg-slate-50 transition-colors">
    <div className="flex items-center gap-4"><div className="p-3 bg-slate-50 rounded-2xl text-slate-400">{icon}</div><span className="font-bold text-slate-700">{label}</span></div>
    <ChevronRight size={18} className="text-slate-300" />
  </button>
);

const HelpSection: React.FC<{ index: string; title: string; purpose: string; steps: string[]; rules: string; stopCondition: string; errors: string }> = ({ index, title, purpose, steps, rules, stopCondition, errors }) => (
  <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-50 space-y-4">
    <div className="flex items-center gap-3"><div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">{index}</div><h3 className="font-bold text-slate-800">{title}</h3></div>
    <p className="text-xs text-slate-500 font-bold">目的: {purpose}</p>
    <div className="bg-slate-50 p-4 rounded-2xl space-y-2"><p className="text-[10px] font-bold text-slate-400 uppercase">测试步骤</p><ol className="text-xs space-y-1">{steps.map((s, i) => <li key={i}>{i + 1}. {s}</li>)}</ol></div>
    <div className="grid grid-cols-1 gap-2 text-[10px] text-slate-400 uppercase font-bold">
      <div>规则: <span className="text-slate-600">{rules}</span></div>
      <div>停止条件: <span className="text-slate-600">{stopCondition}</span></div>
      <div className="bg-red-50 p-2 rounded-xl text-red-400">注意: <span className="text-red-600">{errors}</span></div>
    </div>
  </div>
);

const LoadingOverlay = ({ message }: { message: string }) => (
  <div className="fixed inset-0 bg-white/60 backdrop-blur-md z-50 flex flex-col items-center justify-center p-10 text-center">
    <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl flex flex-col items-center gap-6 animate-in zoom-in duration-300">
      <Loader2 size={48} className="text-blue-600 animate-spin" />
      <p className="font-black text-slate-800 tracking-tight">{message}</p>
    </div>
  </div>
);

export default App;
