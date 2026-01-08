
import React, { useState, useEffect } from 'react';
import { Customer, AnalysisResponse } from './types';
import MapView from './components/MapView';
import CSVUploader from './components/CSVUploader';
import { geocodeAddressBatch, analyzeWithGoogleMaps, calculateOptimalRoute } from './services/geminiService';

const DEMO_DATA: Customer[] = [
  { id: 'd1', name: '株式会社サンプルA', address: '東京都新宿区西新宿2-8-1', tier: 'Tier 1', salesPerson: '佐藤', isGeocoded: true, lat: 35.6895, lng: 139.6917 },
  { id: 'd2', name: 'サンプル商事B', address: '東京都千代田区丸の内1-1-1', tier: 'Tier 2', salesPerson: '田中', isGeocoded: true, lat: 35.6812, lng: 139.7671 },
  { id: 'd3', name: 'デモ工業C', address: '東京都港区芝公園4-2-8', tier: 'Tier 1', salesPerson: '佐藤', isGeocoded: true, lat: 35.6586, lng: 139.7454 },
];

const App: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | undefined>();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [isLocalhost, setIsLocalhost] = useState(false);

  // Initialize: Check localhost and load from URL or LocalStorage
  useEffect(() => {
    setIsLocalhost(window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    // 1. Try loading from URL Hash (for sharing specific state)
    const hash = window.location.hash;
    if (hash && hash.length > 1) {
      try {
        const decoded = JSON.parse(atob(hash.substring(1)));
        if (Array.isArray(decoded)) {
          setCustomers(decoded);
          // Clear hash to prevent accidental re-loading
          window.history.replaceState(null, '', window.location.pathname);
          return;
        }
      } catch (e) {
        console.error("Failed to decode shared URL data", e);
      }
    }

    // 2. Fallback to LocalStorage
    const saved = localStorage.getItem('ss_customer_data');
    if (saved) {
      try {
        setCustomers(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load saved data");
      }
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        (err) => console.log("Location access denied")
      );
    }
  }, []);

  useEffect(() => {
    if (customers.length > 0) {
      localStorage.setItem('ss_customer_data', JSON.stringify(customers));
    }
  }, [customers]);

  const handleLoadDemo = () => {
    setCustomers(DEMO_DATA);
  };

  const handleCopyUrl = async (withData: boolean = false) => {
    let url = window.location.origin + window.location.pathname;
    
    if (withData && customers.length > 0) {
      // Encode up to 20 customers into the URL to avoid length limits
      const shareData = customers.slice(0, 20);
      const encoded = btoa(JSON.stringify(shareData));
      url += `#${encoded}`;
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopyStatus('success');
      setTimeout(() => setCopyStatus('idle'), 2000);
    } catch (err) {
      setCopyStatus('error');
    }
  };

  const exportData = () => {
    const dataStr = JSON.stringify(customers, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `customers_map_data_${new Date().toISOString().slice(0,10)}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        setCustomers(json);
        setIsShareModalOpen(false);
        alert('データを正常にインポートしました。');
      } catch (err) {
        alert('データのインポートに失敗しました。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const startGeocoding = async () => {
    if (customers.length === 0 || isProcessing) return;
    setIsProcessing(true);
    setProcessingProgress(0);
    const workingSet = [...customers];
    const toProcessIndices = workingSet.map((c, i) => (!c.isGeocoded ? i : -1)).filter(i => i !== -1);
    const totalToProcess = toProcessIndices.length;
    
    for (let i = 0; i < totalToProcess; i += 5) {
      const chunkIndices = toProcessIndices.slice(i, i + 5);
      const results = await geocodeAddressBatch(chunkIndices.map(idx => workingSet[idx].address));
      results.forEach((res, idx) => {
        if (res) workingSet[chunkIndices[idx]] = { ...workingSet[chunkIndices[idx]], ...res, isGeocoded: true };
      });
      setCustomers([...workingSet]);
      setProcessingProgress(Math.round(((i + chunkIndices.length) / totalToProcess) * 100));
    }
    setIsProcessing(false);
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedCount = customers.filter(c => c.selected).length;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 font-sans">
      {/* Top Banner for Localhost Warning */}
      {isLocalhost && customers.length > 0 && (
        <div className="absolute top-0 left-0 right-0 z-[1000] bg-rose-600 text-white px-4 py-2 text-center text-[10px] font-black uppercase tracking-[0.2em] shadow-lg animate-in slide-in-from-top duration-500">
          ⚠️ 注意: 現在のURL (localhost) は、あなたのPC以外では開きません。共有するには右上のボタンから「共有用URL」を生成してください。
        </div>
      )}

      <aside className="w-80 md:w-96 flex-shrink-0 flex flex-col border-r border-slate-200 bg-white shadow-sm z-[20]">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start pt-10">
          <div>
            <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2 tracking-tighter">
              <span className="p-2 bg-emerald-500 rounded-xl text-white shadow-lg shadow-emerald-100">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 20l-5.447-2.724A2 2 0 013 15.486V4.414a2 2 0 012.553-1.914L10 4l5.447-2.724A2 2 0 0118 3.186v11.072a2 2 0 01-1.447 1.914L11 18l-2 2z" />
                </svg>
              </span>
              SS課 ルート営業
            </h1>
            <p className="text-[10px] text-slate-400 mt-2 uppercase tracking-[0.2em] font-black">Internal Routing Assistant</p>
          </div>
          <button 
            onClick={() => setIsShareModalOpen(true)}
            className="p-2 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-xl transition-all border-2 border-slate-100 hover:border-emerald-200"
            title="共有オプションを表示"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6a3 3 0 100-2.684m0 2.684l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          </button>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden">
          {customers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="mb-6 p-4 bg-emerald-50 rounded-full text-emerald-500">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-slate-700 mb-2">顧客データがありません</h2>
              <button onClick={handleLoadDemo} className="px-6 py-2.5 bg-slate-800 text-white rounded-xl text-xs font-black shadow-xl hover:bg-black transition-all">デモデータで試す</button>
            </div>
          ) : (
            <>
              <div className="p-4 space-y-3">
                <input
                  type="text"
                  placeholder="顧客を検索..."
                  className="w-full px-4 py-2 bg-slate-50 border-transparent rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <button 
                  onClick={startGeocoding}
                  disabled={isProcessing || customers.every(c => c.isGeocoded)}
                  className="w-full py-2 bg-emerald-600 text-white rounded-xl text-[11px] font-black disabled:bg-slate-200 transition-all"
                >
                  {isProcessing ? `解析中 ${processingProgress}%` : '全住所をマッピング'}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto bg-slate-50 px-3 py-2 space-y-2">
                {filteredCustomers.map(customer => (
                  <div 
                    key={customer.id}
                    onClick={() => setSelectedCustomerId(customer.id)}
                    className={`p-4 rounded-2xl cursor-pointer transition-all border-2 bg-white flex items-start gap-3 ${
                      selectedCustomerId === customer.id ? 'border-emerald-500 shadow-xl scale-[1.02]' : 'border-transparent hover:border-emerald-100'
                    }`}
                  >
                    <input 
                      type="checkbox" 
                      checked={customer.selected || false}
                      onChange={(e) => {
                        e.stopPropagation();
                        setCustomers(prev => prev.map(c => c.id === customer.id ? { ...c, selected: !c.selected } : c));
                      }}
                      className="mt-1 w-5 h-5 rounded-lg border-slate-200 text-emerald-500"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-black text-slate-800 text-sm truncate">{customer.name}</h3>
                      <p className="text-[10px] text-slate-400 truncate">{customer.address}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-white border-t border-slate-100 space-y-2">
                {selectedCount >= 2 && (
                  <button onClick={async () => {
                    setIsAnalyzing(true);
                    setAnalysis(await calculateOptimalRoute(customers.filter(c => c.selected), userLocation));
                    setIsAnalyzing(false);
                  }} className="w-full py-3 bg-emerald-600 text-white rounded-2xl text-sm font-black shadow-lg">ルート検索</button>
                )}
                <button onClick={async () => {
                  setIsAnalyzing(true);
                  setAnalysis(await analyzeWithGoogleMaps(customers, userLocation));
                  setIsAnalyzing(false);
                }} className="w-full py-3 bg-slate-900 text-white rounded-2xl text-sm font-black">全体をAI分析</button>
              </div>
            </>
          )}
        </div>
      </aside>

      <main className="flex-1 relative bg-slate-200">
        {customers.length === 0 ? (
          <div className="absolute inset-0 z-[100] flex items-center justify-center bg-slate-50 p-6">
            <div className="w-full max-w-xl text-center">
              <CSVUploader onDataLoaded={setCustomers} />
            </div>
          </div>
        ) : (
          <MapView 
            customers={customers} 
            selectedCustomerId={selectedCustomerId}
            onMarkerClick={(c) => setSelectedCustomerId(c.id)}
          />
        )}

        {/* Share Modal UI */}
        {isShareModalOpen && (
          <div className="absolute inset-0 z-[3000] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-6" onClick={() => setIsShareModalOpen(false)}>
            <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
              <div className="p-8">
                <h2 className="text-2xl font-black text-slate-800 tracking-tighter mb-6">社内の同僚と共有する</h2>
                
                <div className="space-y-4">
                  {/* Option 1: Share State via URL */}
                  <div className="p-5 bg-emerald-50 rounded-2xl border-2 border-emerald-100">
                    <h3 className="text-xs font-black text-emerald-800 uppercase tracking-widest mb-1">1. 地図の状態をURLで送る</h3>
                    <p className="text-[10px] text-emerald-600 mb-4 font-bold">マッピングした顧客データを含んだURLを生成します。これを送れば同僚も同じ地図を見れます。</p>
                    <button 
                      onClick={() => handleCopyUrl(true)}
                      className={`w-full py-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 shadow-lg ${
                        copyStatus === 'success' ? 'bg-emerald-600 text-white' : 'bg-emerald-500 text-white hover:bg-emerald-600'
                      }`}
                    >
                      {copyStatus === 'success' ? '共有用URLをコピーしました！' : '共有用URLを生成してコピー'}
                    </button>
                  </div>

                  {/* Option 2: Export Data */}
                  <div className="p-5 bg-indigo-50 rounded-2xl border-2 border-indigo-100">
                    <h3 className="text-xs font-black text-indigo-800 uppercase tracking-widest mb-1">2. データをファイルで渡す</h3>
                    <p className="text-[10px] text-indigo-600 mb-4 font-bold">保存したJSONファイルをチャット等で送り、相手に「読み込み」してもらう方法です。</p>
                    <div className="flex gap-2">
                      <button onClick={exportData} className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-xs font-black shadow-lg">ファイルを保存</button>
                      <label className="flex-1 py-3 bg-white border-2 border-indigo-600 text-indigo-600 rounded-xl text-xs font-black text-center cursor-pointer">
                        読み込み
                        <input type="file" accept=".json" className="hidden" onChange={importData} />
                      </label>
                    </div>
                  </div>

                  {/* Option 3: Deployment Help */}
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">3. 全社公開したい場合 (IT担当向け)</h3>
                    <p className="text-[9px] text-slate-500 font-bold leading-relaxed">
                      GitHubにアップロードし、Vercel等でデプロイすることで、社内限定の常設URLを発行できます。
                      <a href="https://vercel.com/docs" target="_blank" className="text-indigo-500 ml-1 underline">詳しく見る</a>
                    </p>
                  </div>
                </div>

                <button onClick={() => setIsShareModalOpen(false)} className="mt-8 w-full py-3 text-slate-400 text-xs font-black hover:text-slate-600">閉じる</button>
              </div>
            </div>
          </div>
        )}

        {isAnalyzing && (
          <div className="absolute inset-0 z-[2000] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-white p-8 rounded-[2rem] shadow-2xl flex flex-col items-center gap-4">
              <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="font-black text-slate-800">AIが巡回ルートを計算中...</p>
            </div>
          </div>
        )}

        {analysis && (
          <div className="absolute top-12 right-8 w-96 max-h-[80%] bg-white/95 backdrop-blur-xl shadow-2xl rounded-[2rem] border border-white overflow-hidden flex flex-col z-[1500] animate-in slide-in-from-right">
            <div className="p-6 bg-emerald-600 text-white flex justify-between items-center">
              <h3 className="font-black">分析・ルート結果</h3>
              <button onClick={() => setAnalysis(null)} className="p-1 hover:bg-white/20 rounded-lg">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-sm leading-relaxed text-slate-700 whitespace-pre-wrap font-medium">
              {analysis.text}
              <div className="mt-6 space-y-2">
                {analysis.links.map((link, i) => (
                  <a key={i} href={link.uri} target="_blank" className="block p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-black hover:bg-emerald-100 truncate">📍 {link.title}</a>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
