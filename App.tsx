
import React, { useState, useEffect } from 'react';
import { Customer, AnalysisResponse } from './types';
import MapView from './components/MapView';
import CSVUploader from './components/CSVUploader';
import { geocodeAddressBatch, analyzeWithGoogleMaps, calculateOptimalRoute } from './services/geminiService';

const App: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | undefined>();

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        (err) => console.log("Location access denied")
      );
    }
  }, []);

  const startGeocoding = async () => {
    if (customers.length === 0 || isProcessing) return;
    setIsProcessing(true);
    setProcessingProgress(0);
    
    const BATCH_SIZE = 10;
    const workingSet = [...customers];
    const toProcessIndices = workingSet
      .map((c, i) => (!c.isGeocoded ? i : -1))
      .filter(i => i !== -1);
    
    const totalToProcess = toProcessIndices.length;
    
    for (let i = 0; i < totalToProcess; i += BATCH_SIZE) {
      const chunkIndices = toProcessIndices.slice(i, i + BATCH_SIZE);
      const chunkAddresses = chunkIndices.map(idx => workingSet[idx].address);
      const results = await geocodeAddressBatch(chunkAddresses);
      
      results.forEach((result, resultIdx) => {
        if (result) {
          const originalIdx = chunkIndices[resultIdx];
          workingSet[originalIdx] = {
            ...workingSet[originalIdx],
            lat: result.lat,
            lng: result.lng,
            isGeocoded: true
          };
        }
      });
      
      setCustomers([...workingSet]);
      setProcessingProgress(Math.min(100, Math.round(((i + chunkIndices.length) / totalToProcess) * 100)));
      await new Promise(r => setTimeout(r, 100));
    }
    
    setIsProcessing(false);
  };

  const handleToggleSelect = (id: string) => {
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, selected: !c.selected } : c));
  };

  const handleSelectAll = () => {
    const allSelected = filteredCustomers.every(c => c.selected);
    const targetIds = new Set(filteredCustomers.map(c => c.id));
    setCustomers(prev => prev.map(c => targetIds.has(c.id) ? { ...c, selected: !allSelected } : c));
  };

  const selectedCount = customers.filter(c => c.selected).length;

  const handleRouteSearch = async () => {
    const selected = customers.filter(c => c.selected);
    if (selected.length < 2) {
      alert("ルートを計算するには2件以上の顧客を選択してください。");
      return;
    }
    setIsAnalyzing(true);
    setAnalysis(null); // Clear previous results to show loading state
    try {
      const result = await calculateOptimalRoute(selected, userLocation);
      setAnalysis(result);
    } catch (err) {
      console.error(err);
      alert("ルートの計算に失敗しました。");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyze = async () => {
    if (customers.length === 0) return;
    setIsAnalyzing(true);
    setAnalysis(null);
    try {
      const result = await analyzeWithGoogleMaps(customers, userLocation);
      setAnalysis(result);
    } catch (err) {
      console.error(err);
      alert("分析に失敗しました。");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getTierColorClass = (tier: string = '') => {
    const t = tier.toString().toUpperCase();
    if (t.includes('1') || t.includes('S') || t.includes('A') || t.includes('高') || t.includes('HIGH')) {
      return 'bg-rose-50 text-rose-600 border-rose-100';
    }
    if (t.includes('2') || t.includes('B') || t.includes('中') || t.includes('MID')) {
      return 'bg-emerald-50 text-emerald-600 border-emerald-100';
    }
    if (t.includes('3') || t.includes('C') || t.includes('低') || t.includes('LOW')) {
      return 'bg-blue-50 text-blue-600 border-blue-100';
    }
    return 'bg-slate-50 text-slate-500 border-slate-100';
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.salesPerson && c.salesPerson.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 font-sans">
      <aside className="w-80 md:w-96 flex-shrink-0 flex flex-col border-r border-slate-200 bg-white shadow-sm z-[20]">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2 tracking-tighter">
            <span className="p-2 bg-emerald-500 rounded-xl text-white shadow-lg shadow-emerald-100">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 20l-5.447-2.724A2 2 0 013 15.486V4.414a2 2 0 012.553-1.914L10 4l5.447-2.724A2 2 0 0118 3.186v11.072a2 2 0 01-1.447 1.914L11 18l-2 2z" />
              </svg>
            </span>
            SS課 ルート営業
          </h1>
          <p className="text-[10px] text-slate-400 mt-2 uppercase tracking-[0.2em] font-black">Google Maps Routing AI</p>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden">
          {customers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="mb-6 p-4 bg-emerald-50 rounded-full text-emerald-500">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-slate-700 mb-2">CSVを読み込む</h2>
              <p className="text-xs text-slate-400 mb-6 leading-relaxed">まずは顧客データを読み込みましょう</p>
            </div>
          ) : (
            <>
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="検索..."
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border-transparent rounded-xl text-sm font-medium focus:ring-2 focus:ring-emerald-500"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <svg className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <button 
                    onClick={handleSelectAll}
                    className="px-3 py-2 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-black hover:bg-slate-200 transition-colors uppercase whitespace-nowrap"
                  >
                    全選択/解除
                  </button>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={startGeocoding}
                    disabled={isProcessing || customers.every(c => c.isGeocoded)}
                    className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-[11px] font-black disabled:bg-slate-200 transition-all flex items-center justify-center gap-2"
                  >
                    {isProcessing ? `解析中 ${processingProgress}%` : '一括マッピング'}
                  </button>
                  <button onClick={() => setCustomers([])} className="px-3 py-2 bg-slate-100 text-slate-400 rounded-xl hover:bg-slate-200">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-slate-50 px-3 py-2 space-y-2">
                {filteredCustomers.map(customer => (
                  <div 
                    key={customer.id}
                    onClick={() => setSelectedCustomerId(customer.id)}
                    className={`p-4 rounded-2xl cursor-pointer transition-all border-2 flex gap-3 ${
                      selectedCustomerId === customer.id ? 'border-emerald-500 bg-white shadow-xl' : 'border-transparent bg-white hover:border-emerald-200'
                    }`}
                  >
                    <div className="pt-1">
                      <input 
                        type="checkbox" 
                        checked={customer.selected || false}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleToggleSelect(customer.id);
                        }}
                        className="w-5 h-5 rounded-lg border-2 border-slate-200 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <h3 className="font-black text-slate-800 text-sm leading-tight truncate">{customer.name}</h3>
                        <div className="flex gap-1 ml-2 flex-shrink-0">
                          <a 
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(customer.address)}`} 
                            target="_blank" 
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-emerald-500 hover:border-emerald-500 transition-colors"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </a>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-1 mb-2">{customer.address}</p>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <span>担当: {customer.salesPerson || '-'}</span>
                        <span className={`px-2 py-0.5 border rounded text-[9px] font-black ${getTierColorClass(customer.tier)}`}>
                          {customer.tier || 'NO TIER'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-white border-t border-slate-100 flex flex-col gap-2">
                {selectedCount >= 2 && (
                  <button 
                    onClick={handleRouteSearch}
                    disabled={isAnalyzing}
                    className="w-full py-3 bg-emerald-600 text-white rounded-2xl text-sm font-black flex items-center justify-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                    {isAnalyzing ? 'ルート算出中...' : `選択した ${selectedCount} 件の最適ルート`}
                  </button>
                )}
                <button 
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || isProcessing || customers.length === 0}
                  className="w-full py-3 bg-slate-900 text-white rounded-2xl text-sm font-black flex items-center justify-center gap-2 hover:bg-black disabled:opacity-30 transition-all"
                >
                  <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A2 2 0 013 15.486V4.414a2 2 0 012.553-1.914L10 4l5.447-2.724A2 2 0 0118 3.186v11.072a2 2 0 01-1.447 1.914L11 18l-2 2z" />
                  </svg>
                  全体分布を分析
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      <main className="flex-1 relative bg-slate-200">
        {customers.length === 0 ? (
          <div className="absolute inset-0 z-[100] flex items-center justify-center bg-slate-50 p-6">
            <div className="w-full max-w-2xl">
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

        {/* Loading Overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 z-[2000] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-4 border border-white/20">
              <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="font-black text-slate-800 tracking-tighter">AIが最適な巡回ルートを計算中...</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Google Maps Grounding Engine</p>
            </div>
          </div>
        )}

        {/* Analysis Results Panel - High Z-Index to stay on top */}
        {analysis && (
          <div className="absolute top-8 right-8 w-96 max-h-[85%] bg-white/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] rounded-[2rem] border border-white overflow-hidden flex flex-col z-[1500] animate-in slide-in-from-right duration-500">
            <div className="p-6 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white flex justify-between items-center shadow-lg">
              <h3 className="font-black text-lg tracking-tight flex items-center gap-2">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                AI ルート・分析結果
              </h3>
              <button onClick={() => setAnalysis(null)} className="hover:bg-white/20 p-2 rounded-xl transition-all">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-7 overflow-y-auto text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap font-bold bg-white/50">
              {analysis.text}
              
              {analysis.links.length > 0 && (
                <div className="mt-8 pt-8 border-t border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Google Maps 参照スポット</p>
                  <div className="grid gap-2">
                    {analysis.links.map((link, i) => (
                      <a 
                        key={i} 
                        href={link.uri} 
                        target="_blank" 
                        rel="noreferrer"
                        className="group flex items-center gap-3 p-4 bg-white border border-slate-100 rounded-2xl text-[11px] font-black text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200 transition-all shadow-sm"
                      >
                        <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg group-hover:bg-emerald-200 transition-colors">
                          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          </svg>
                        </div>
                        <span className="truncate flex-1">{link.title}</span>
                        <svg className="w-3 h-3 text-slate-300 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" />
                        </svg>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center">
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Powered by Gemini 2.5 Flash & Google Maps</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
