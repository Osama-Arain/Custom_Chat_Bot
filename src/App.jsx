import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import * as mammoth from 'mammoth';
import { 
  Send, Loader, AlertCircle, CheckCircle, Paperclip, FileText, X, 
  MessageSquare, Code2, Database, Zap, BookOpen, Lightbulb, Rocket, Menu, XIcon
} from 'lucide-react';

// ============================================
// HEALTHMATE PROJECT KNOWLEDGE BASE
// ============================================
const HEALTHMATE_KNOWLEDGE_BASE = `
# 🏥 HealthMate Project - Complete Knowledge Base

## 📱 Project Overview
HealthMate is a comprehensive health management application:
- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Node.js + Express + MongoDB
- **AI Integration**: Groq API (LLaMA 3.3 70B)
- **Storage**: Cloudinary
- **Authentication**: JWT

## 🗄️ Database Models

### User Model
- name, email, password (hashed), age, gender, bloodType, medicalHistory, emergencyContact, phone, createdAt

### File Model (Medical Reports)
- user (ref), fileName, fileType (blood_test, xray, ultrasound, mri, ct_scan), reportDate, fileUrl (Cloudinary), uploadedAt, description, analysis (ref)

### AiInsight Model
- user (ref), file (ref), summary (english/urdu/hindi), abnormalValues (array), recommendations, riskFactors, disclaimer, generatedAt, model

### Vitals Model
- user (ref), bloodPressure, heartRate, sugarLevel, weight, temperature, oxygenSaturation, notes, recordedAt

### Notification Model
- user (ref), title, message, type (file_uploaded, analysis_ready, reminder, appointment), relatedId, read, createdAt

## 🔌 Backend API Endpoints

### Authentication (/api/auth)
- POST /api/auth/register - Register new user
- POST /api/auth/login - Login user
- GET /api/auth/me - Get current profile
- PUT /api/auth/update - Update profile

### Files (/api/files)
- POST /api/files/upload - Upload medical report
- GET /api/files - Get all files
- DELETE /api/files/:id - Delete file
- GET /api/files/search - Search with filters

### Insights (/api/insights)
- POST /api/insights - Generate AI insight
- GET /api/insights - Get all insights
- GET /api/insights/:id/export-pdf - Export as PDF

### Vitals (/api/vitals)
- POST /api/vitals - Add vital readings
- GET /api/vitals - Get all vitals
- GET /api/vitals/stats - Get health statistics

### Notifications (/api/notifications)
- GET /api/notifications - Get all notifications
- PUT /api/notifications/:id - Mark as read
- DELETE /api/notifications/:id - Delete notification

## 🎨 Frontend Pages
Dashboard, UploadReport, ViewReport, AddVitals, Timeline, Analytics, Profile, Appointments

## 🤖 AI Features
- Report analysis with Groq API
- Abnormal value detection
- Bilingual summaries (English + Urdu)
- Medical recommendations
- Risk factor assessment

## ✨ Key Features
✅ User authentication & authorization
✅ Medical report upload (PDF, Word, Image)
✅ AI-powered report analysis
✅ Bilingual support (English + Urdu)
✅ Health vital tracking
✅ Report search & filtering
✅ Real-time notifications
✅ Analytics dashboard
✅ PDF export functionality
✅ Appointment scheduling
`;

// ============================================
// ERROR BOUNDARY
// ============================================
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 bg-red-900 text-red-100 rounded border border-red-700">
          <p className="font-semibold">⚠️ Error rendering content</p>
          <p className="text-sm mt-1">Try refreshing or ask the question again</p>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================
// MAIN CHATBOT COMPONENT
// ============================================
function HealthMateProChatbot() {
  const [messages, setMessages] = useState([
   { 
  role: "assistant", 
  content: `🏥 **HealthMate Knowledge Assistant** 🚀

Ask anything related to this project  .`
}

  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [processingFile, setProcessingFile] = useState(false);
  const [toastNotification, setToastNotification] = useState(null);
  const [showSidebar, setShowSidebar] = useState(true);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);



  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  // Load PDF.js library
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.async = true;
    script.onload = () => {
      if (window['pdfjs-dist/build/pdf']) {
        window['pdfjs-dist/build/pdf'].GlobalWorkerOptions.workerSrc = 
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
    };
    document.head.appendChild(script);
  }, []);

  // Show toast notification
  const showToast = (message, type = 'success') => {
    setToastNotification({ message, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  // PDF text extraction
  const extractTextFromPDF = async (file) => {
    return new Promise(async (resolve, reject) => {
      try {
        const pdfjsLib = window['pdfjs-dist/build/pdf'];
        
        if (!pdfjsLib) {
          reject(new Error("PDF.js library not loaded. Please refresh."));
          return;
        }

        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        
        let fullText = "";
        
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map(item => item.str)
            .join(' ')
            .trim();
          
          if (pageText) {
            fullText += `${pageText}\n`;
          }
        }
        
        if (fullText.trim().length < 10) {
          reject(new Error("No text found. Might be a scanned PDF."));
          return;
        }
        
        resolve(fullText.trim());
      } catch (error) {
        reject(new Error(`PDF read error: ${error.message}`));
      }
    });
  };

  // Word document extraction
  const extractTextFromWord = async (file) => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      
      if (!result.value || result.value.trim().length < 10) {
        throw new Error("No text found in Word file");
      }
      
      return result.value;
    } catch (error) {
      throw new Error(`Word error: ${error.message}`);
    }
  };

  // Plain text extraction
  const extractTextFromTxt = async (file) => {
    try {
      const text = await file.text();
      if (!text || text.trim().length < 10) {
        throw new Error("Text file is empty");
      }
      return text;
    } catch (error) {
      throw new Error(`Text error: ${error.message}`);
    }
  };

  // File upload handler
  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;
    
    setProcessingFile(true);

    for (const file of files) {
      try {
        let content = "";
        const fileName = file.name.toLowerCase();

        if (fileName.endsWith('.pdf') || file.type === 'application/pdf') {
          content = await extractTextFromPDF(file);
        } 
        else if (fileName.endsWith('.docx') || fileName.endsWith('.doc') || 
                 file.type.includes('word')) {
          content = await extractTextFromWord(file);
        } 
        else if (fileName.endsWith('.txt') || file.type.startsWith('text/')) {
          content = await extractTextFromTxt(file);
        } 
        else {
          throw new Error("Unsupported format. Use PDF, Word, or Text.");
        }

        if (!content || content.trim().length === 0) {
          throw new Error("No content extracted.");
        }

        const newDoc = {
          id: Date.now() + Math.random(),
          name: file.name,
          content: content,
          size: (file.size / 1024).toFixed(2) + " KB",
          charCount: content.length,
          type: fileName.endsWith('.pdf') ? 'PDF' : fileName.endsWith('.docx') || fileName.endsWith('.doc') ? 'Word' : 'Text'
        };
        
        setDocuments(prev => [...prev, newDoc]);
        showToast(`✅ ${file.name} uploaded!`, 'success');

      } catch (error) {
        showToast(`❌ ${file.name}: ${error.message}`, 'error');
      }
    }

    setProcessingFile(false);
    event.target.value = "";
  };

  // Remove document
  const removeDocument = (id) => {
    setDocuments(prev => prev.filter(d => d.id !== id));
    showToast('🗑️ Document removed', 'info');
  };

  // Clear all documents
  const clearAllDocuments = () => {
    setDocuments([]);
    showToast('🗑️ All documents cleared', 'info');
  };

  // Check if query is document-related
  const isDocumentQuery = (query) => {
    const docKeywords = [
      'document', 'file', 'pdf', 'doc', 'paper', 'report', 'assignment',
      'what does', 'what is', 'explain', 'summary', 'summarize', 'tell me about',
      'information', 'details', 'content', 'written', 'mentioned', 'states',
      'according to', 'in the', 'from the', 'based on', 'کیا', 'کیسے', 'بتاؤ'
    ];
    
    const lowerQuery = query.toLowerCase();
    return docKeywords.some(keyword => lowerQuery.includes(keyword));
  };

  // Send message with Groq API
  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage = { role: "user", content: input };
    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    
    const needsDocContext = documents.length > 0 && isDocumentQuery(currentInput);
    setLoading(true);

    try {
      let systemPrompt = `You are HealthMate Project Knowledge Assistant. You know everything about HealthMate health management app.

${HEALTHMATE_KNOWLEDGE_BASE}`;

      if (documents.length > 0 && needsDocContext) {
        systemPrompt += `\n\n📚 UPLOADED DOCUMENTS (${documents.length}):\n\n`;
        
        documents.forEach((doc, idx) => {
          const contentChunk = doc.content.length > 10000 
            ? doc.content.substring(0, 10000) + "\n[content truncated due to length]"
            : doc.content;
          
          systemPrompt += `\n=== DOCUMENT ${idx + 1}: ${doc.name} ===\n${contentChunk}\n\n`;
        });

        systemPrompt += `\nAnalyze and answer based on the documents. If information is not in documents, say clearly.`;
      }

      const apiMessages = [
        { 
          role: "system", 
          content: systemPrompt
        },
        ...messages.slice(-6).filter(m => m.role !== "system"),
        userMessage
      ];

      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: apiMessages,
          temperature: needsDocContext ? 0.2 : 0.7,
          max_tokens: 2500
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `API Error: ${response.status}`);
      }

      const data = await response.json();
      const aiReply = data.choices[0].message.content;

      setMessages(prev => [...prev, { role: "assistant", content: aiReply }]);
      
    } catch (error) {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: `❌ Error: ${error.message}\n\nPlease try again or check your query.`
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const quickQuestions = [
    "Project structure dikha",
    "Database models batao",
    "API endpoints list kar",
    "Features suggest kar",
    "File upload implementation",
    "Best practices"
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white flex">
      {/* Toast Notification */}
      {toastNotification && (
        <div className="fixed top-4 right-4 z-50 animate-[slideIn_0.3s_ease-out]">
          <div className={`
            ${toastNotification.type === 'success' ? 'bg-green-500' : 
              toastNotification.type === 'error' ? 'bg-red-500' : 'bg-blue-500'}
            text-white px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3 min-w-[300px] max-w-md
          `}>
            {toastNotification.type === 'success' && <CheckCircle className="w-5 h-5 flex-shrink-0" />}
            {toastNotification.type === 'error' && <AlertCircle className="w-5 h-5 flex-shrink-0" />}
            {toastNotification.type === 'info' && <FileText className="w-5 h-5 flex-shrink-0" />}
            <p className="text-sm font-medium">{toastNotification.message}</p>
          </div>
        </div>
      )}

      {/* Sidebar */}
      {showSidebar && (
        <div className="w-80 bg-slate-800 border-r border-slate-700 p-5 overflow-y-auto flex flex-col">
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-700">
            <div className="bg-gradient-to-br from-green-500 to-emerald-500 p-2 rounded-lg">
              <Rocket className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold">HealthMate Bot</h1>
              <p className="text-xs text-slate-400">Knowledge + Document AI</p>
            </div>
          </div>

         

       
        </div>
      )}

      {/* Main Chat */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-800 to-slate-700 border-b border-slate-600 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <button 
            onClick={() => setShowSidebar(!showSidebar)}
            className="p-2 hover:bg-slate-600 rounded-lg transition"
          >
            {showSidebar ? <XIcon className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <h1 className="text-lg font-bold flex items-center gap-2">
            <Code2 className="w-5 h-5 text-green-400" />
            HealthMate Assistant
          </h1>
          <div className="w-5" />
        </div>

        {/* Documents Bar */}
        {documents.length > 0 && (
          <div className="bg-slate-800 border-b border-slate-700 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-slate-200">📂 Uploaded Documents ({documents.length})</p>
              <button
                onClick={clearAllDocuments}
                className="text-xs text-red-400 hover:text-red-300 font-medium hover:underline"
              >
                Clear All
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 overflow-y-auto max-h-32">
              {documents.map(doc => (
                <div key={doc.id} className="bg-slate-700 border border-slate-600 rounded-lg p-2 hover:bg-slate-600 transition">
                  <div className="flex items-start gap-2">
                    <FileText className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-200 truncate" title={doc.name}>
                        {doc.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {doc.type} • {doc.size}
                      </p>
                    </div>
                    <button
                      onClick={() => removeDocument(doc.id)}
                      className="text-red-400 hover:text-red-300 p-1 transition flex-shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Processing File Notification */}
        {processingFile && (
          <div className="bg-amber-900/30 border-l-4 border-amber-500 p-3 mx-4 mt-3 rounded-lg">
            <div className="flex items-center gap-3">
              <Loader className="w-4 h-4 text-amber-400 animate-spin" />
              <span className="text-sm font-medium text-amber-200">Reading file...</span>
            </div>
          </div>
        )}

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <ErrorBoundary>
                <div className={`max-w-3xl p-4 rounded-lg ${
                  msg.role === "user"
                    ? "bg-gradient-to-br from-green-600 to-green-700 text-white rounded-br-none"
                    : "bg-slate-700 text-slate-100 rounded-bl-none border border-slate-600"
                }`}>
                  <ReactMarkdown 
                    remarkPlugins={[remarkGfm]}
                    components={{
                      strong: ({children}) => <strong className="font-bold text-green-300">{children}</strong>,
                      em: ({children}) => <em className="italic">{children}</em>,
                      h1: ({children}) => <h1 className="text-xl font-bold mt-3 mb-2 text-green-300">{children}</h1>,
                      h2: ({children}) => <h2 className="text-lg font-bold mt-2 mb-1 text-green-300">{children}</h2>,
                      h3: ({children}) => <h3 className="text-base font-semibold mt-2 mb-1 text-green-300">{children}</h3>,
                      ul: ({children}) => <ul className="list-disc list-inside space-y-1 my-2 ml-2">{children}</ul>,
                      ol: ({children}) => <ol className="list-decimal list-inside space-y-1 my-2 ml-2">{children}</ol>,
                      li: ({children}) => <li className="ml-1">{children}</li>,
                      p: ({children}) => <p className="my-1 leading-relaxed">{children}</p>,
                      code: ({inline, children}) => inline ? 
                        <code className="bg-slate-800 px-2 py-0.5 rounded text-sm font-mono text-yellow-300">{children}</code> :
                        <pre className="bg-slate-900 text-green-400 p-3 rounded-lg overflow-x-auto my-2 text-sm"><code>{children}</code></pre>
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>
              </ErrorBoundary>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-700 p-4 rounded-lg flex items-center gap-3 rounded-bl-none border border-slate-600">
                <Loader className="w-4 h-4 animate-spin text-green-400" />
                <span className="text-sm">thinking...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="bg-slate-800 border-t border-slate-700 p-5">
          <div className="flex gap-3 items-end">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={processingFile || loading}
              className="p-3 text-slate-400 hover:text-green-400 hover:bg-slate-700 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
              title="Upload PDF/Word/Text file"
            >
              <Paperclip className="w-6 h-6" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              multiple
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
            />
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Ask anything .."
              className="flex-1 bg-slate-700 border border-slate-600 rounded-lg px-4 py-3 text-white placeholder-slate-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 resize-none"
              rows="2"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || loading}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 rounded-lg flex items-center gap-2 font-semibold transition transform hover:scale-105"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2 text-center">HealthMate Bot  can make mistakes. Check important info.</p>
        </div>
      </div>

      {/* Custom Animation Styles */}
      <style>{`
        @keyframes slideIn {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}

export default HealthMateProChatbot;