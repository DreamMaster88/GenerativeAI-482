import { useState, useCallback, useRef, ChangeEvent, DragEvent, useMemo } from 'react';
import { 
  Upload, 
  FileText, 
  Download, 
  Trash2, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Info,
  PieChart as PieChartIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip, 
  Legend 
} from 'recharts';
import { extractTransactions } from './services/geminiService';
import { Transaction } from './types';
import ChatInterface from './components/ChatInterface';

const COLORS = [
  '#4f46e5', '#10b981', '#f59e0b', '#ef4444', 
  '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'
];

export default function App() {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const [currentFile, setCurrentFile] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length > 0) {
      setFiles(prev => [...prev, ...selectedFiles]);
      setError(null);
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length > 0) {
      setFiles(prev => [...prev, ...droppedFiles]);
      setError(null);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const reset = () => {
    setFiles([]);
    setTransactions([]);
    setProcessedCount(0);
    setCurrentFile(null);
    setError(null);
    setIsProcessing(false);
  };

  const processFile = async () => {
    if (files.length === 0) return;

    setIsProcessing(true);
    setError(null);
    setProcessedCount(0);
    const allResults: Transaction[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setCurrentFile(file.name);
        try {
          const results = await extractTransactions(file);
          allResults.push(...results);
        } catch (err) {
          console.error(`Error processing ${file.name}:`, err);
        }
        setProcessedCount(i + 1);
      }
      
      if (allResults.length === 0 && files.length > 0) {
        throw new Error("No transactions found across all provided statements.");
      }
      
      setTransactions(allResults);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred during processing.');
    } finally {
      setIsProcessing(false);
      setCurrentFile(null);
    }
  };

  const downloadCSV = () => {
    if (transactions.length === 0) return;

    const headers = ['Date', 'Description', 'Amount', 'Category', 'Notes'];
    const csvContent = [
      headers.join(','),
      ...transactions.map(t => [
        `"${t.date}"`,
        `"${t.description.replace(/"/g, '""')}"`,
        t.amount,
        `"${t.category}"`,
        `"${(t.notes || '').replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `bank_statement_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const stats = useMemo(() => ({
    totalIncome: transactions.filter(t => t.amount > 0).reduce((acc, t) => acc + t.amount, 0),
    totalExpenses: Math.abs(transactions.filter(t => t.amount < 0).reduce((acc, t) => acc + t.amount, 0)),
    transactionCount: transactions.length
  }), [transactions]);

  const categoryData = useMemo(() => {
    const categories: Record<string, number> = {};
    transactions.forEach(t => {
      if (t.amount < 0) {
        const cat = t.category.toLowerCase().trim();
        categories[cat] = (categories[cat] || 0) + Math.abs(t.amount);
      }
    });

    return Object.entries(categories)
      .map(([name, value]) => ({ 
        name: name.charAt(0).toUpperCase() + name.slice(1), 
        value: Number(value.toFixed(2)) 
      }))
      .sort((a, b) => b.value - a.value);
  }, [transactions]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-md">
              <FileText size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-800">StatementSense</h1>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Transaction Extraction</p>
            </div>
          </div>
          
          <div className="flex gap-4">
            <button
              onClick={() => window.open('https://ai.studio', '_blank')}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-full transition-colors flex items-center gap-2"
            >
              Learn more
              <Info size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Left Column: Upload & Stats */}
          <div className="lg:col-span-1 space-y-6">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 shadow-indigo-100/50"
            >
              <h2 className="text-lg font-semibold mb-4 text-slate-800">Upload Statements</h2>
              
              <div 
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group mb-4"
              >
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                  accept="image/*,.pdf"
                  multiple
                />
                <div className="bg-slate-100 p-4 rounded-full w-fit mx-auto mb-4 group-hover:bg-indigo-100 transition-colors">
                  <Upload className="text-slate-500 group-hover:text-indigo-600" size={32} />
                </div>
                <p className="text-sm font-medium text-slate-700">Drop your files here</p>
                <p className="text-xs text-slate-400 mt-1">PDF or image files supported</p>
              </div>

              {files.length > 0 && (
                <div className="space-y-4">
                  <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                    {files.map((f, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                        <div className="bg-white p-1.5 rounded text-indigo-600 shadow-sm">
                          <FileText size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold truncate text-slate-800">{f.name}</p>
                          <p className="text-xs text-slate-400">{(f.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                        <button 
                          onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                          className="text-slate-400 hover:text-red-500 transition-colors p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {!isProcessing && transactions.length === 0 && (
                    <button
                      onClick={processFile}
                      className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-[0.98]"
                    >
                      Process {files.length} {files.length === 1 ? 'Statement' : 'Statements'}
                    </button>
                  )}
                  
                  {transactions.length > 0 && (
                    <button
                      onClick={reset}
                      className="w-full border border-slate-200 text-slate-600 py-2 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors"
                    >
                      Clear and start over
                    </button>
                  )}
                </div>
              )}
            </motion.div>

            {transactions.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Quick Overview</p>
                  <div className="space-y-4">
                    <div className="flex justify-between items-end">
                      <div>
                        <p className="text-xs text-slate-500 font-medium">Deposits</p>
                        <p className="text-xl font-bold text-emerald-600">+${stats.totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-emerald-50 p-2 rounded-lg text-emerald-600">
                        <TrendingUp size={20} />
                      </div>
                    </div>
                    <div className="flex justify-between items-end">
                      <div>
                        <p className="text-xs text-slate-500 font-medium">Expenses</p>
                        <p className="text-xl font-bold text-rose-600">-${stats.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-rose-50 p-2 rounded-lg text-rose-600">
                        <TrendingDown size={20} />
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={downloadCSV}
                  className="w-full bg-slate-800 text-white py-3 rounded-xl font-semibold hover:bg-slate-900 transition-all flex items-center justify-center gap-2 shadow-lg shadow-slate-200 active:scale-[0.98]"
                >
                  <Download size={18} />
                  Export to CSV
                </button>
              </motion.div>
            )}
          </div>

          {/* Right Column: Content */}
          <div className="lg:col-span-3 min-h-[400px]">
            <AnimatePresence mode="wait">
              {isProcessing ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="bg-white p-12 rounded-2xl shadow-sm border border-slate-200 flex flex-col items-center justify-center h-[500px] text-center"
                >
                  <div className="relative mb-8">
                    <Loader2 className="text-indigo-600 animate-spin" size={80} strokeWidth={1.5} />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-sm font-bold text-indigo-600">
                        {Math.round((processedCount / files.length) * 100)}%
                      </span>
                    </div>
                  </div>
                  
                  <h3 className="text-2xl font-bold text-slate-800 mb-2">Analyzing Statements</h3>
                  <p className="text-slate-500 max-w-sm mb-10 leading-relaxed">
                    Processing your documents with Gemini 2.0 Flash Vision...
                  </p>

                  <div className="w-full max-w-md bg-slate-100 rounded-full h-2 mb-8 overflow-hidden">
                    <motion.div 
                      className="bg-indigo-600 h-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${(processedCount / files.length) * 100}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4 w-full max-w-md">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total</p>
                      <p className="text-lg font-bold text-slate-800">{files.length}</p>
                    </div>
                    <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                      <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">Done</p>
                      <p className="text-lg font-bold text-indigo-600">{processedCount}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Pending</p>
                      <p className="text-lg font-bold text-slate-800">{files.length - processedCount}</p>
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    {currentFile && (
                      <motion.div
                        key={currentFile}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="mt-8 flex items-center gap-2 text-sm text-slate-400"
                      >
                        <FileText size={16} />
                        <span className="truncate max-w-[200px] italic">Extracting: {currentFile}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ) : error ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-rose-50 border border-rose-200 p-8 rounded-2xl flex flex-col items-center text-center"
                >
                  <div className="bg-white p-4 rounded-full text-rose-500 shadow-sm mb-4">
                    <AlertCircle size={48} />
                  </div>
                  <h3 className="text-lg font-bold text-rose-800 mb-2">Processing Failed</h3>
                  <p className="text-rose-600 mb-6 max-w-sm">{error}</p>
                  <button
                    onClick={processFile}
                    className="px-6 py-2 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700 transition-colors"
                  >
                    Try Again
                  </button>
                </motion.div>
              ) : transactions.length > 0 ? (
                <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                  <div className="xl:col-span-3 space-y-6">
                    {/* Summary Dashboard */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between group hover:border-indigo-200 transition-colors">
                        <div className="flex justify-between items-start mb-4">
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total Records</p>
                          <FileText size={16} className="text-slate-300 group-hover:text-indigo-400 transition-colors" />
                        </div>
                        <p className="text-4xl font-light text-slate-900 leading-none">{stats.transactionCount}</p>
                        <p className="text-xs text-slate-400 mt-2 font-medium italic">Scanned entries</p>
                      </div>

                      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between group hover:border-emerald-200 transition-colors">
                        <div className="flex justify-between items-start mb-4">
                          <p className="text-xs font-bold text-emerald-500 uppercase tracking-widest">Total Income</p>
                          <TrendingUp size={16} className="text-emerald-300 group-hover:text-emerald-500 transition-colors" />
                        </div>
                        <p className="text-4xl font-light text-emerald-600 leading-none">
                          +${stats.totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-slate-400 mt-2 font-medium italic">Deposits & Credits</p>
                      </div>

                      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between group hover:border-rose-200 transition-colors">
                        <div className="flex justify-between items-start mb-4">
                          <p className="text-xs font-bold text-rose-500 uppercase tracking-widest">Total Spending</p>
                          <TrendingDown size={16} className="text-rose-300 group-hover:text-rose-500 transition-colors" />
                        </div>
                        <p className="text-4xl font-light text-rose-600 leading-none">
                          -${stats.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-slate-400 mt-2 font-medium italic">Payments & Debits</p>
                      </div>
                    </div>

                    {/* Charts & Visualization */}
                    {categoryData.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                          <div className="flex items-center gap-2 mb-6">
                            <PieChartIcon size={18} className="text-indigo-500" />
                            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-widest">Spending by Category</h3>
                          </div>
                          <div className="h-[250px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={categoryData}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={50}
                                  outerRadius={80}
                                  paddingAngle={5}
                                  dataKey="value"
                                >
                                  {categoryData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip 
                                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                  formatter={(value: number) => [`$${value.toLocaleString()}`, 'Spent']}
                                />
                                <Legend 
                                  layout="vertical" 
                                  align="right" 
                                  verticalAlign="middle"
                                  iconType="circle"
                                  wrapperStyle={{ paddingLeft: '20px', fontSize: '10px' }}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        <div className="bg-slate-900 p-6 rounded-2xl text-white shadow-xl flex flex-col justify-between">
                          <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Top Exp. Category</p>
                            <h4 className="text-xl font-bold mb-1">{categoryData[0]?.name}</h4>
                            <p className="text-slate-400 text-xs">Primary spending source</p>
                          </div>
                          <div className="mt-8 pt-6 border-t border-slate-800">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Avg Category</span>
                              <span className="text-xs font-mono font-bold">
                                ${(categoryData.reduce((acc, c) => acc + c.value, 0) / categoryData.length).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div className="w-full bg-slate-800 h-1 rounded-full mt-2 overflow-hidden">
                              <div className="bg-indigo-500 h-full w-[65%]" />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                      <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 size={18} className="text-emerald-500" />
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                            Transaction History
                          </span>
                        </div>
                      </div>
                      <div className="overflow-x-auto max-h-[500px]">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50/50 sticky top-0 bg-slate-50 z-[1]">
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 italic">Date</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 italic">Description</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 italic text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {transactions.map((t, idx) => (
                              <motion.tr 
                                key={idx}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: idx * 0.005 }}
                                className="hover:bg-slate-50/80 transition-colors group border-b border-slate-50 last:border-0"
                              >
                                <td className="px-6 py-3 text-[12px] font-medium text-slate-500 whitespace-nowrap font-mono">{t.date}</td>
                                <td className="px-6 py-3">
                                  <p className="text-[13px] font-semibold text-slate-800 underline decoration-indigo-200 decoration-2 underline-offset-4">{t.description}</p>
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mr-2">{t.category}</span>
                                </td>
                                <td className={`px-6 py-3 text-[13px] font-bold text-right whitespace-nowrap font-mono ${t.amount >= 0 ? 'text-emerald-600' : 'text-slate-800'}`}>
                                  {t.amount >= 0 ? '+' : ''}{t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                              </motion.tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  <div className="xl:col-span-2 h-[800px] xl:sticky xl:top-[96px]">
                    <ChatInterface transactions={transactions} />
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-12 bg-indigo-50/20 rounded-2xl border border-dashed border-indigo-200">
                  <div className="bg-white p-6 rounded-full shadow-sm text-indigo-400 mb-6">
                    <FileText size={64} strokeWidth={1.5} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 mb-2">No Statement Selected</h3>
                  <p className="text-slate-500 max-w-sm text-center mb-8">
                    Upload a bank statement in PDF or image format to automatically extract your transaction history.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 w-full max-w-md">
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                      <p className="text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">Step 1</p>
                      <p className="text-sm font-semibold text-slate-800">Upload Doc</p>
                      <p className="text-xs text-slate-500 mt-1">PDF or image of any bank statement.</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                      <p className="text-xs font-bold text-indigo-500 uppercase tracking-widest mb-1">Step 2</p>
                      <p className="text-sm font-semibold text-slate-800">AI Extraction</p>
                      <p className="text-xs text-slate-500 mt-1">Gemini identifies all entries automatically.</p>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-slate-200">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-center md:text-left">
            <h4 className="font-bold text-slate-800">StatementSense OCR</h4>
            <p className="text-sm text-slate-500">Powered by Gemini 2.0 Flash Vision</p>
          </div>
          <div className="flex gap-8 text-sm font-medium text-slate-400">
            <span className="hover:text-slate-600 cursor-pointer transition-colors">Privacy Policy</span>
            <span className="hover:text-slate-600 cursor-pointer transition-colors">Terms of Service</span>
            <span className="hover:text-slate-600 cursor-pointer transition-colors">Contact Support</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

