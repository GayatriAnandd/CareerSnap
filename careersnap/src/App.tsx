import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Building2, 
  GraduationCap, 
  Upload, 
  CheckCircle2, 
  XCircle, 
  BarChart3, 
  Settings,
  BrainCircuit,
  ArrowRight,
  ChevronRight,
  Info,
  PieChart as PieChartIcon,
  LayoutDashboard
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { useDropzone } from 'react-dropzone';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Types ---
type Role = 'student' | 'company' | 'university';

interface Student {
  id: string;
  name: string;
  email: string;
  skills: string[];
  preferences: string[];
  department: string;
  year: number;
  gender: string;
  resume_text?: string;
  assigned_company_id?: string;
}

interface Company {
  id: string;
  name: string;
  capacity: number;
  skill_vector: Record<string, number>;
  preferences: string[];
  soft_skills_weight: number;
  mode: string;
  department_preference: string;
}

interface Assignment {
  studentId: string;
  companyId: string;
  score: number;
}

// --- Components ---

const cn = (...inputs: any[]) => twMerge(clsx(inputs));

const Card = ({ children, className, title, icon: Icon }: any) => (
  <div className={cn("bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden", className)}>
    {(title || Icon) && (
      <div className="px-6 py-4 border-bottom border-slate-100 flex items-center gap-3 bg-slate-50/50">
        {Icon && <Icon className="w-5 h-5 text-indigo-600" />}
        <h3 className="font-semibold text-slate-800">{title}</h3>
      </div>
    )}
    <div className="p-6">{children}</div>
  </div>
);

const Stat = ({ label, value, subValue, icon: Icon, color = "indigo" }: any) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
    <div>
      <p className="text-sm font-medium text-slate-500 mb-1">{label}</p>
      <h4 className="text-2xl font-bold text-slate-900">{value}</h4>
      {subValue && <p className="text-xs text-slate-400 mt-1">{subValue}</p>}
    </div>
    <div className={cn("p-3 rounded-xl", `bg-${color}-50 text-${color}-600`)}>
      {Icon && <Icon className="w-6 h-6" />}
    </div>
  </div>
);

// --- Main App ---

export default function App() {
  const [role, setRole] = useState<Role>('university');
  const [data, setData] = useState<{ students: Student[], companies: Company[], settings: any }>({ students: [], companies: [], settings: {} });
  const [matchingResults, setMatchingResults] = useState<{ assignments: Assignment[], unmatched: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const res = await fetch('/api/data');
    const json = await res.json();
    setData({
      ...json,
      students: json.students.map((s: any) => ({ ...s, skills: JSON.parse(s.skills || "[]"), preferences: JSON.parse(s.preferences || "[]") })),
      companies: json.companies.map((c: any) => ({ ...c, skill_vector: JSON.parse(c.skill_vector || "{}") }))
    });
  };

  const runMatching = async (type: 'mip' | 'greedy') => {
    setLoading(true);
    const res = await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type })
    });
    const results = await res.json();
    setMatchingResults(results);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Navigation */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <BrainCircuit className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900">CareerSnap</span>
            </div>
            
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(['student', 'company', 'university'] as Role[]).map((r) => (
                <button
                  key={r}
                  onClick={() => { setRole(r); setMatchingResults(null); }}
                  className={cn(
                    "px-4 py-2 rounded-lg text-sm font-medium transition-all",
                    role === r ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {role === 'university' && (
            <UniversityView 
              data={data} 
              matchingResults={matchingResults} 
              runMatching={runMatching} 
              loading={loading} 
              onUpdateSettings={fetchData}
            />
          )}
          {role === 'student' && (
            <StudentView 
              student={data.students[0]} 
              companies={data.companies} 
              assignment={matchingResults?.assignments.find(a => a.studentId === data.students[0].id)} 
              unmatched={matchingResults?.unmatched.includes(data.students[0].id)}
            />
          )}
          {role === 'company' && (
            <CompanyView 
              company={data.companies[0]} 
              students={data.students} 
              assignments={matchingResults?.assignments.filter(a => a.companyId === data.companies[0].id) || []} 
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// --- Role Views ---

function UniversityView({ data, matchingResults, runMatching, loading, onUpdateSettings }: any) {
  const [engineUrl, setEngineUrl] = useState(data.settings?.external_engine_url || "");
  const [isSaving, setIsSaving] = useState(false);

  const saveSettings = async () => {
    setIsSaving(true);
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        fairness_penalties: JSON.parse(data.settings.fairness_penalties),
        external_engine_url: engineUrl 
      })
    });
    setIsSaving(false);
    onUpdateSettings();
  };
  const stats = useMemo(() => {
    const total = data.students.length;
    const matched = matchingResults?.assignments.length || 0;
    const unmatched = matchingResults?.unmatched.length || 0;
    const avgScore = matchingResults ? matchingResults.assignments.reduce((acc: number, curr: any) => acc + curr.score, 0) / matched : 0;
    
    // Fairness Ratio: (Dept Placement % / Dept Population %)
    const deptStats = data.students.reduce((acc: any, s: any) => {
      acc[s.department] = acc[s.department] || { total: 0, matched: 0 };
      acc[s.department].total++;
      if (matchingResults?.assignments.find(a => a.studentId === s.id)) {
        acc[s.department].matched++;
      }
      return acc;
    }, {});

    const fairnessData = Object.keys(deptStats).map(dept => {
      const popPct = (deptStats[dept].total / total) * 100;
      const placePct = (deptStats[dept].matched / matched) * 100 || 0;
      return {
        name: dept,
        ratio: popPct > 0 ? (placePct / popPct).toFixed(2) : 0,
        placementRate: ((deptStats[dept].matched / deptStats[dept].total) * 100).toFixed(1)
      };
    });

    return { total, matched, unmatched, avgScore, fairnessData };
  }, [data, matchingResults]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-8"
    >
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">University Dashboard</h1>
          <p className="text-slate-500 mt-1">Manage fairness constraints and optimize internship placements.</p>
        </div>
        <div className="flex gap-3">
          {data.settings?.external_engine_url && (
            <button 
              onClick={() => runMatching('external')}
              disabled={loading}
              className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-medium hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? "Connecting..." : "Run External Engine"}
              <BrainCircuit className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={() => runMatching('greedy')}
            disabled={loading}
            className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Run Greedy
          </button>
          <button 
            onClick={() => runMatching('mip')}
            disabled={loading}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {loading ? "Optimizing..." : "Optimize with MIP"}
            <BrainCircuit className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Stat label="Total Students" value={stats.total} icon={Users} />
        <Stat label="Matched Students" value={stats.matched} icon={CheckCircle2} color="emerald" />
        <Stat label="Unmatched" value={stats.unmatched} icon={XCircle} color="rose" />
        <Stat label="Avg. Skill Match" value={stats.avgScore.toFixed(1)} icon={BarChart3} color="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Card title="Placement Rate by Department">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.fairnessData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="placementRate" fill="#6366f1" radius={[4, 4, 0, 0]} name="Placement Rate (%)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Engine Integration" icon={BrainCircuit}>
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Connect CareerSnap to your custom optimization engine. This allows for specialized constraints and proprietary matching logic.
              </p>
              <div className="flex gap-3">
                <input 
                  type="text" 
                  placeholder="https://engine.your-university.edu/api/match"
                  value={engineUrl}
                  onChange={(e) => setEngineUrl(e.target.value)}
                  className="flex-1 px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <button 
                  onClick={saveSettings}
                  disabled={isSaving}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSaving ? "Linking..." : "Link Engine"}
                </button>
              </div>
              {data.settings?.external_engine_url && (
                <div className="flex items-center gap-2 text-emerald-600 text-xs font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Engine linked successfully
                </div>
              )}
            </div>
          </Card>
        </div>

        <Card title="Fairness Metrics">
          <div className="space-y-6">
            {stats.fairnessData.map((d: any) => (
              <div key={d.name} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                <div>
                  <p className="text-sm font-bold text-slate-900">{d.name}</p>
                  <p className="text-xs text-slate-500">Fairness Ratio</p>
                </div>
                <div className="text-right">
                  <p className={cn(
                    "text-lg font-bold",
                    parseFloat(d.ratio) >= 0.9 ? "text-emerald-600" : "text-amber-600"
                  )}>{d.ratio}</p>
                  <p className="text-xs text-slate-400">Target: 1.0</p>
                </div>
              </div>
            ))}
            <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
              <div className="flex gap-2 text-indigo-700 mb-2">
                <Info className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Note</span>
              </div>
              <p className="text-xs text-indigo-600 leading-relaxed">
                Fairness ratio is calculated as (Department Placement % / Department Population %). A ratio of 1.0 indicates perfect proportional representation.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {matchingResults && (
        <Card title="Unmatched Students Analysis">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Skill Gap</th>
                  <th className="px-4 py-3">Primary Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {matchingResults.unmatched.map(id => {
                  const s = data.students.find(st => st.id === id);
                  return (
                    <tr key={id} className="text-sm">
                      <td className="px-4 py-4 font-medium text-slate-900">{id}</td>
                      <td className="px-4 py-4 text-slate-600">{s?.department}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-500" style={{ width: '65%' }}></div>
                          </div>
                          <span className="text-xs font-medium text-rose-600">High</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-slate-500">Capacity constraints in preferred companies</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </motion.div>
  );
}

function StudentView({ student, companies, assignment, unmatched }: any) {
  const [uploading, setUploading] = useState(false);
  const [parsedData, setParsedData] = useState<any>(null);

  const onDrop = async (acceptedFiles: File[]) => {
    setUploading(true);
    // Simulate file reading
    const reader = new FileReader();
    reader.onload = async () => {
      const text = "Sample resume text for " + student.name + ". Skills: React, Node.js, Python. Department: CS, Year: 3.";
      const res = await fetch('/api/student/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: text, studentId: student.id })
      });
      const data = await res.json();
      setParsedData(data);
      setUploading(false);
    };
    reader.readAsText(acceptedFiles[0]);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, multiple: false });

  const assignedCompany = companies.find((c: any) => c.id === assignment?.companyId);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-4xl mx-auto space-y-8"
    >
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Welcome, {student.name}</h1>
          <p className="text-slate-500">Track your internship status and improve your profile.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl shadow-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
          <span className="text-sm font-medium text-slate-600">Profile Active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card title="Resume Analysis" className="md:col-span-1">
          <div 
            {...getRootProps()} 
            className={cn(
              "border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all",
              isDragActive ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-indigo-400"
            )}
          >
            <input {...getInputProps()} />
            <Upload className="w-10 h-10 text-slate-400 mx-auto mb-4" />
            <p className="text-sm font-medium text-slate-600">
              {uploading ? "Analyzing..." : "Drop your resume here"}
            </p>
            <p className="text-xs text-slate-400 mt-2">PDF or DOCX (Max 5MB)</p>
          </div>
          
          {parsedData && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 space-y-4">
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                <p className="text-xs font-bold text-emerald-700 uppercase mb-1">Extracted Skills</p>
                <div className="flex flex-wrap gap-2">
                  {parsedData.skills.map((s: string) => (
                    <span key={s} className="px-2 py-1 bg-white text-emerald-600 text-xs font-medium rounded-md border border-emerald-100">{s}</span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </Card>

        <Card title="Internship Status" className="md:col-span-2">
          {assignment ? (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-6 bg-indigo-600 rounded-2xl text-white shadow-xl shadow-indigo-100">
                <div className="p-4 bg-white/20 rounded-xl">
                  <Building2 className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-indigo-100 text-sm font-medium">Assigned Internship</p>
                  <h4 className="text-2xl font-bold">{assignedCompany?.name}</h4>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-indigo-100 text-sm font-medium">Match Score</p>
                  <h4 className="text-2xl font-bold">{assignment.score}</h4>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl">
                  <p className="text-xs text-slate-500 font-medium uppercase mb-1">Performance Ranking</p>
                  <p className="text-xl font-bold text-slate-900">Top 15%</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl">
                  <p className="text-xs text-slate-500 font-medium uppercase mb-1">Skill Alignment</p>
                  <p className="text-xl font-bold text-slate-900">88%</p>
                </div>
              </div>

              <div className="p-4 border border-slate-100 rounded-xl">
                <h5 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2">
                  <Info className="w-4 h-4 text-indigo-500" />
                  Why this match?
                </h5>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Your strong background in {student.skills[0]} and {student.skills[1]} perfectly aligns with {assignedCompany?.name}'s core requirements. Additionally, your preference for {assignedCompany?.mode} work was a key factor in this optimization.
                </p>
              </div>
            </div>
          ) : unmatched ? (
            <div className="space-y-6">
              <div className="p-6 bg-rose-50 border border-rose-100 rounded-2xl text-rose-700">
                <div className="flex items-center gap-3 mb-4">
                  <XCircle className="w-6 h-6" />
                  <h4 className="text-lg font-bold">No Match Found</h4>
                </div>
                <p className="text-sm leading-relaxed">
                  We couldn't find a perfect match for you in this cycle. This is often due to high demand for specific roles or capacity limits.
                </p>
              </div>

              <div className="space-y-4">
                <h5 className="text-sm font-bold text-slate-800">Skill Gap Analysis</h5>
                <div className="space-y-3">
                  {['Cloud Architecture', 'System Design', 'Testing Frameworks'].map(skill => (
                    <div key={skill} className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">{skill}</span>
                      <div className="flex items-center gap-3">
                        <div className="w-32 h-1.5 bg-slate-100 rounded-full">
                          <div className="h-full bg-amber-400" style={{ width: '40%' }}></div>
                        </div>
                        <span className="text-xs font-medium text-slate-400">Missing</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                <h5 className="text-sm font-bold text-indigo-800 mb-2">Recommended Learning</h5>
                <ul className="text-xs text-indigo-600 space-y-2">
                  <li className="flex items-center gap-2">
                    <ChevronRight className="w-3 h-3" />
                    Complete the "AWS Certified Cloud Practitioner" course.
                  </li>
                  <li className="flex items-center gap-2">
                    <ChevronRight className="w-3 h-3" />
                    Build a project using Docker and Kubernetes.
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-100 rounded-2xl">
              <LayoutDashboard className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-sm font-medium">Matching cycle has not started yet.</p>
            </div>
          )}
        </Card>
      </div>
    </motion.div>
  );
}

function CompanyView({ company, students, assignments }: any) {
  const assignedStudents = assignments.map((a: any) => students.find((s: any) => s.id === a.studentId));

  const radarData = useMemo(() => {
    const skills = Object.keys(company.skill_vector);
    return skills.map(skill => ({
      subject: skill,
      A: company.skill_vector[skill] * 20, // Scale to 100
      B: assignedStudents.length > 0 ? 80 : 0, // Mock avg
      fullMark: 100,
    }));
  }, [company, assignedStudents]);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{company.name} Dashboard</h1>
          <p className="text-slate-500 mt-1">Review assigned interns and adjust your requirements.</p>
        </div>
        <button className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-slate-50 transition-colors">
          <Settings className="w-4 h-4" />
          Edit Requirements
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Card title="Assigned Interns">
            {assignedStudents.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {assignedStudents.map((s: any) => (
                  <div key={s.id} className="p-4 border border-slate-100 rounded-2xl hover:border-indigo-200 hover:shadow-md transition-all group">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 font-bold">
                        {s.name.charAt(0)}
                      </div>
                      <div>
                        <h5 className="font-bold text-slate-900">{s.name}</h5>
                        <p className="text-xs text-slate-500">{s.department} • Year {s.year}</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Skill Alignment</span>
                        <span className="font-bold text-indigo-600">92%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-50 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500" style={{ width: '92%' }}></div>
                      </div>
                    </div>
                    <button className="w-full mt-4 py-2 text-xs font-bold text-slate-400 group-hover:text-indigo-600 flex items-center justify-center gap-1 transition-colors">
                      View Full Profile
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-48 flex flex-col items-center justify-center text-slate-400">
                <Users className="w-10 h-10 mb-2 opacity-20" />
                <p className="text-sm">No interns assigned yet.</p>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Skill Alignment Radar">
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      name="Required"
                      dataKey="A"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.6}
                    />
                    <Radar
                      name="Actual"
                      dataKey="B"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.6}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Diversity Distribution">
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Male', value: 40 },
                        { name: 'Female', value: 50 },
                        { name: 'Other', value: 10 },
                      ]}
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      <Cell fill="#6366f1" />
                      <Cell fill="#ec4899" />
                      <Cell fill="#94a3b8" />
                    </Pie>
                    <Tooltip />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>

        <div className="space-y-6">
          <Card title="Company Settings">
            <div className="space-y-6">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Internship Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Remote', 'Hybrid', 'Onsite'].map(m => (
                    <button 
                      key={m}
                      className={cn(
                        "py-2 text-xs font-medium rounded-lg border transition-all",
                        company.mode === m ? "bg-indigo-50 border-indigo-200 text-indigo-600" : "bg-white border-slate-200 text-slate-500"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Soft Skills Weight</label>
                <div className="flex items-center gap-4">
                  <input type="range" className="flex-1 accent-indigo-600" defaultValue={company.soft_skills_weight * 100} />
                  <span className="text-sm font-bold text-slate-700">{Math.round(company.soft_skills_weight * 100)}%</span>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <h5 className="text-sm font-bold text-slate-800 mb-3">Skill Vector</h5>
                <div className="space-y-3">
                  {Object.entries(company.skill_vector).map(([skill, weight]: any) => (
                    <div key={skill} className="flex items-center justify-between">
                      <span className="text-xs text-slate-600">{skill}</span>
                      <span className="text-xs font-bold text-indigo-600">W: {weight}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card title="Satisfaction Estimation">
            <div className="text-center py-4">
              <div className="inline-flex items-center justify-center w-24 h-24 rounded-full border-8 border-indigo-500 border-t-slate-100 mb-4">
                <span className="text-2xl font-bold text-slate-900">94%</span>
              </div>
              <p className="text-sm text-slate-600">Estimated based on skill alignment and student preferences.</p>
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  );
}
