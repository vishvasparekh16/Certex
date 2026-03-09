import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Database, FileJson, MessageSquare, Send, Sparkles, Loader2, AlertCircle, RefreshCw, ChevronRight, UploadCloud, FileText, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type Message = {
  id: string;
  role: 'user' | 'model';
  text: string;
};

export default function App() {
  const [unstructuredData, setUnstructuredData] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [structuredData, setStructuredData] = useState('');
  const [isStructuring, setIsStructuring] = useState(false);
  const [structureError, setStructureError] = useState<string | null>(null);
  
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [currentQuery, setCurrentQuery] = useState('');
  const [isReasoning, setIsReasoning] = useState(false);
  
  const [activeTab, setActiveTab] = useState<'data' | 'chat'>('data');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (file: File) => {
    if (!file) return;
    
    setFileName(file.name);
    
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setUnstructuredData(text);
    };
    reader.onerror = () => {
      setStructureError("Failed to read file.");
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const clearFile = () => {
    setFileName(null);
    setUnstructuredData('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Auto-scroll chat
  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, activeTab]);

  const handleStructureData = async () => {
    if (!unstructuredData.trim()) return;
    
    setIsStructuring(true);
    setStructureError(null);
    
    try {
      const prompt = `
        You are an expert data extraction and structuring assistant.
        Your task is to convert the following unstructured data into a structured JSON format.

        Unstructured Data:
        """
        ${unstructuredData}
        """

        Specifications / Desired Structure:
        """
        ${specifications || "Extract all key entities, relationships, and relevant metrics. Return a well-structured JSON object."}
        """

        Return ONLY valid JSON. Do not include markdown formatting like \`\`\`json.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const jsonText = response.text || '{}';
      
      try {
        const parsed = JSON.parse(jsonText);
        setStructuredData(JSON.stringify(parsed, null, 2));
      } catch (e) {
        setStructuredData(jsonText);
      }
      
      setActiveTab('data');
      // Reset chat when new data is structured
      setChatHistory([]);
    } catch (error: any) {
      setStructureError(error.message || "Failed to structure data.");
    } finally {
      setIsStructuring(false);
    }
  };

  const handleReasoning = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentQuery.trim() || !structuredData) return;

    const userQuery = currentQuery;
    setCurrentQuery('');
    
    const newMessage: Message = { id: Date.now().toString(), role: 'user', text: userQuery };
    setChatHistory(prev => [...prev, newMessage]);
    setIsReasoning(true);

    try {
      // Build conversation history for context
      const historyContext = chatHistory.map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.text}`).join('\n\n');
      
      const prompt = `
        You are an expert data analyst and reasoning engine. You have been provided with the following structured data:

        \`\`\`json
        ${structuredData}
        \`\`\`

        Please answer the user's question based on this data. Be concise, accurate, and provide reasoning if necessary.
        If the data doesn't contain the answer, state that clearly.

        Previous Conversation:
        ${historyContext}

        User Question: ${userQuery}
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      setChatHistory(prev => [...prev, { 
        id: (Date.now() + 1).toString(), 
        role: 'model', 
        text: response.text || 'No response generated.' 
      }]);
    } catch (error: any) {
      setChatHistory(prev => [...prev, { 
        id: (Date.now() + 1).toString(), 
        role: 'model', 
        text: `Error: ${error.message}` 
      }]);
    } finally {
      setIsReasoning(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleReasoning();
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-neutral-200 px-6 py-4 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm">
            <Database className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Data Structurer & Reasoner</h1>
            <p className="text-sm text-neutral-500">Convert unstructured text to JSON and analyze it</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Panel: Input */}
        <div className="flex flex-col gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden flex flex-col h-[calc(100vh-8rem)]">
            <div className="p-5 border-b border-neutral-100 bg-neutral-50/50">
              <h2 className="font-medium flex items-center gap-2">
                <FileJson className="w-4 h-4 text-indigo-600" />
                Input Configuration
              </h2>
            </div>
            
            <div className="p-5 flex-1 overflow-y-auto flex flex-col gap-5">
              <div className="flex flex-col gap-2 flex-1">
                <label className="text-sm font-medium text-neutral-700">
                  Unstructured Data
                </label>
                {!fileName ? (
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex-1 w-full border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors p-6 ${
                      isDragging 
                        ? 'border-indigo-500 bg-indigo-50/50' 
                        : 'border-neutral-300 bg-neutral-50 hover:bg-neutral-100 hover:border-neutral-400'
                    }`}
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      className="hidden" 
                      accept=".txt,.csv,.json,.md,.log" 
                    />
                    <UploadCloud className={`w-10 h-10 mb-3 ${isDragging ? 'text-indigo-500' : 'text-neutral-400'}`} />
                    <p className="text-sm font-medium text-neutral-700 mb-1">Click to upload or drag and drop</p>
                    <p className="text-xs text-neutral-500 text-center">TXT, CSV, JSON, MD, LOG files supported</p>
                  </div>
                ) : (
                  <div className="flex-1 w-full flex flex-col gap-3 min-h-0">
                    <div className="flex items-center justify-between p-3 bg-indigo-50 border border-indigo-100 rounded-lg shrink-0">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="p-2 bg-white rounded-md shadow-sm">
                          <FileText className="w-5 h-5 text-indigo-600" />
                        </div>
                        <div className="truncate">
                          <p className="text-sm font-medium text-indigo-900 truncate">{fileName}</p>
                          <p className="text-xs text-indigo-700/70">File loaded successfully</p>
                        </div>
                      </div>
                      <button 
                        onClick={clearFile}
                        className="p-2 text-indigo-600 hover:bg-indigo-100 rounded-md transition-colors"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    
                    <div className="flex-1 bg-neutral-50 border border-neutral-200 rounded-xl p-4 overflow-y-auto">
                      <pre className="text-xs font-mono text-neutral-600 whitespace-pre-wrap break-words">
                        {unstructuredData.length > 1000 
                          ? unstructuredData.substring(0, 1000) + '\n\n... (preview truncated)' 
                          : unstructuredData}
                      </pre>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 h-48">
                <label htmlFor="specifications" className="text-sm font-medium text-neutral-700">
                  Desired Structure / Specifications (Optional)
                </label>
                <textarea
                  id="specifications"
                  value={specifications}
                  onChange={(e) => setSpecifications(e.target.value)}
                  placeholder="e.g., Extract all names, dates, and amounts. Group by category. Use camelCase keys."
                  className="flex-1 w-full p-4 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none resize-none transition-all text-sm"
                />
              </div>
            </div>

            <div className="p-5 border-t border-neutral-100 bg-neutral-50/50">
              {structureError && (
                <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm flex items-start gap-2 border border-red-100">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>{structureError}</p>
                </div>
              )}
              <button
                onClick={handleStructureData}
                disabled={!unstructuredData.trim() || isStructuring}
                className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {isStructuring ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Structuring Data...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Convert to Structured Data
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Output & Reasoning */}
        <div className="flex flex-col gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden flex flex-col h-[calc(100vh-8rem)]">
            
            {/* Tabs */}
            <div className="flex border-b border-neutral-200 bg-neutral-50/50">
              <button
                onClick={() => setActiveTab('data')}
                className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                  activeTab === 'data' 
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' 
                    : 'text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100/50'
                }`}
              >
                <FileJson className="w-4 h-4" />
                Structured Data
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                disabled={!structuredData}
                className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                  !structuredData ? 'opacity-50 cursor-not-allowed' : ''
                } ${
                  activeTab === 'chat' 
                    ? 'text-indigo-600 border-b-2 border-indigo-600 bg-white' 
                    : 'text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100/50'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                Reasoning & Chat
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-hidden relative bg-neutral-50">
              <AnimatePresence mode="wait">
                {activeTab === 'data' ? (
                  <motion.div
                    key="data-tab"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 p-5 overflow-auto"
                  >
                    {structuredData ? (
                      <pre className="text-sm font-mono text-neutral-800 bg-white p-4 rounded-xl border border-neutral-200 shadow-sm overflow-x-auto">
                        <code>{structuredData}</code>
                      </pre>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-neutral-400 gap-3">
                        <Database className="w-12 h-12 opacity-20" />
                        <p className="text-sm">Structured data will appear here</p>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="chat-tab"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 flex flex-col"
                  >
                    {/* Chat Messages */}
                    <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
                      {chatHistory.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-neutral-400 gap-3">
                          <MessageSquare className="w-12 h-12 opacity-20" />
                          <p className="text-sm">Ask questions about your structured data</p>
                        </div>
                      ) : (
                        chatHistory.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                                msg.role === 'user'
                                  ? 'bg-indigo-600 text-white rounded-tr-sm'
                                  : 'bg-white border border-neutral-200 text-neutral-800 rounded-tl-sm shadow-sm'
                              }`}
                            >
                              {msg.role === 'user' ? (
                                <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                              ) : (
                                <div className="text-sm prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-neutral-100 prose-pre:text-neutral-800">
                                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                      {isReasoning && (
                        <div className="flex justify-start">
                          <div className="bg-white border border-neutral-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                            <span className="text-sm text-neutral-500">Analyzing data...</span>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Chat Input */}
                    <div className="p-4 bg-white border-t border-neutral-200">
                      <form onSubmit={handleReasoning} className="relative flex items-end gap-2">
                        <textarea
                          value={currentQuery}
                          onChange={(e) => setCurrentQuery(e.target.value)}
                          onKeyDown={handleKeyDown}
                          placeholder="Ask a question about the data... (Press Enter to send)"
                          className="w-full bg-neutral-50 border border-neutral-200 rounded-xl py-3 pl-4 pr-12 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none resize-none min-h-[52px] max-h-[120px] text-sm"
                          rows={1}
                        />
                        <button
                          type="submit"
                          disabled={!currentQuery.trim() || isReasoning}
                          className="absolute right-2 bottom-2 p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}

