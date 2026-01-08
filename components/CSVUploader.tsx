
import React, { useRef, useState, useCallback } from 'react';
import { Customer } from '../types';
import * as XLSX from 'xlsx';

interface CSVUploaderProps {
  onDataLoaded: (customers: Customer[]) => void;
}

const CSVUploader: React.FC<CSVUploaderProps> = ({ onDataLoaded }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const parseCSVRow = (text: string) => {
    const result = [];
    let curVal = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];
      if (char === '"' && inQuotes && nextChar === '"') {
        curVal += '"'; i++;
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(curVal); curVal = "";
      } else {
        curVal += char;
      }
    }
    result.push(curVal);
    return result;
  };

  const processFile = async (file: File) => {
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
    try {
      const buffer = await file.arrayBuffer();
      let rawData: any[] = [];

      if (isExcel) {
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        rawData = XLSX.utils.sheet_to_json(worksheet);
      } else {
        const utf8Decoder = new TextDecoder('utf-8');
        let text = utf8Decoder.decode(buffer);
        // Shift-JIS対応
        if (text.includes('\ufffd')) {
          const sjisDecoder = new TextDecoder('shift-jis');
          text = sjisDecoder.decode(buffer);
        }
        const rows = text.split(/\r?\n/).filter(row => row.trim() !== '');
        if (rows.length < 2) return;
        const headers = parseCSVRow(rows[0]).map(h => h.trim());
        rawData = rows.slice(1).map(row => {
          const values = parseCSVRow(row);
          const obj: any = {};
          headers.forEach((header, i) => { if (values[i] !== undefined) obj[header] = values[i]; });
          return obj;
        });
      }

      const customers = mapDataToCustomers(rawData);
      if (customers.length === 0) {
        alert("有効な住所データが見つかりませんでした。ファイル内の列名（会社名、住所、SS担当者、Tierなど）を確認してください。");
      } else {
        onDataLoaded(customers);
      }
    } catch (error) {
      console.error("File processing failed:", error);
      alert("ファイルの解析に失敗しました。CSVの文字コード(UTF-8推奨)を確認してください。");
    }
  };

  const mapDataToCustomers = (data: any[]): Customer[] => {
    return data.map((obj, index): Customer => {
      const normalizedObj: any = {};
      Object.keys(obj).forEach(key => {
        normalizedObj[key.toString().trim()] = obj[key];
      });

      const findVal = (keywords: string[]) => {
        // 大文字小文字やカッコの有無などを考慮して柔軟に検索
        const key = Object.keys(normalizedObj).find(k => 
          keywords.some(kw => k.includes(kw) || kw.includes(k))
        );
        return key ? String(normalizedObj[key]).trim() : undefined;
      };

      const name = findVal(['会社名', '顧客名', '名前', 'name']) || 'Unknown';
      let address = findVal(['住所', '所在地', 'address', 'forcas_住所']) || '';
      
      // ユーザーの指示に基づき「【SS課】Tier」を最優先で検索
      const tier = findVal(['【SS課】Tier', 'Tier', 'ティア', 'ランク', '優先度', '重要度', 'セグメント', '区分', '等級']) || '';
      
      const salesPerson = findVal(['ss担当', '担当者', 'salesperson', '担当', 'owner']) || '';
      const notes = findVal(['メモ', 'notes', '備考', 'ssメモ']) || '';

      // 住所のクリーニング
      address = address.replace(/[\r\n]/g, " ").replace(/　/g, " ").trim();

      return {
        id: `c-${index}-${Date.now()}`,
        name: name,
        address: address,
        tier: tier,
        salesPerson: salesPerson,
        notes: notes,
        isGeocoded: false
      };
    }).filter(c => c.address && c.address.length > 3);
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  return (
    <div 
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => fileInputRef.current?.click()}
      className={`relative group flex flex-col items-center justify-center p-16 border-4 border-dashed rounded-[2.5rem] transition-all cursor-pointer text-center overflow-hidden ${
        isDragging ? 'border-indigo-500 bg-indigo-50 scale-[1.02] shadow-2xl' : 'border-slate-300 bg-white hover:border-indigo-400'
      }`}
    >
      <input type="file" accept=".csv, .xlsx, .xls" className="hidden" ref={fileInputRef} onChange={onFileChange} />
      
      <div className={`w-24 h-24 rounded-3xl flex items-center justify-center mb-8 transform transition-transform group-hover:scale-110 ${isDragging ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
      </div>

      <h3 className="text-2xl font-black text-slate-800 mb-2 tracking-tight">顧客リストをアップロード</h3>
      <p className="text-slate-400 text-sm font-medium mb-8 max-w-sm mx-auto leading-relaxed">
        ExcelまたはCSVファイルをここにドラッグ＆ドロップしてください。<br/>
        <span className="text-indigo-600 font-bold">「【SS課】Tier」</span>列も自動で読み込みます。
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        <span className="px-4 py-1.5 bg-indigo-50 text-indigo-600 text-[10px] font-black rounded-full uppercase tracking-widest border border-indigo-100">XLSX/CSV</span>
        <span className="px-4 py-1.5 bg-emerald-50 text-emerald-600 text-[10px] font-black rounded-full uppercase tracking-widest border border-emerald-100">日本語対応</span>
        <span className="px-4 py-1.5 bg-rose-50 text-rose-600 text-[10px] font-black rounded-full uppercase tracking-widest border border-rose-100">自動マップ化</span>
      </div>
    </div>
  );
};

export default CSVUploader;
