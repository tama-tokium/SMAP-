
import React, { useState, useEffect } from 'react';
import { HubSpotConfig } from '../types';

interface Props {
  onSave: (config: HubSpotConfig) => void;
  currentConfig: HubSpotConfig | null;
}

const HubSpotSettings: React.FC<Props> = ({ onSave, currentConfig }) => {
  const [config, setConfig] = useState<HubSpotConfig>(currentConfig || {
    accessToken: '',
    propName: 'name',
    propAddress: 'address',
    propSSPerson: 'hubspot_owner_id',
    propTier: 'tier'
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfig({ ...config, [e.target.name]: e.target.value });
  };

  return (
    <div className="space-y-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
      <div className="flex items-center gap-2 mb-2 text-orange-600">
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M18.9 12l-5.3-5.3c-.3-.3-.8-.3-1.1 0L3.1 16.1c-.3.3-.3.8 0 1.1l2.1 2.1c.3.3.8.3 1.1 0l6.3-6.3 4.2 4.2c.3.3.8.3 1.1 0l3.1-3.1c.3-.3.3-.8 0-1.1l-2.1-1z"/>
        </svg>
        <span className="font-black text-sm uppercase tracking-tighter">HubSpot API 設定</span>
      </div>
      
      <div className="space-y-1">
        <label className="text-[10px] font-bold text-slate-400">ACCESS TOKEN (非公開アプリ)</label>
        <input
          type="password"
          name="accessToken"
          value={config.accessToken}
          onChange={handleChange}
          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
          placeholder="pat-na1-..."
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400">住所プロパティ内部名</label>
          <input
            type="text"
            name="propAddress"
            value={config.propAddress}
            onChange={handleChange}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-[10px]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400">SS担当者プロパティ内部名</label>
          <input
            type="text"
            name="propSSPerson"
            value={config.propSSPerson}
            onChange={handleChange}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-[10px]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400">Tierプロパティ内部名</label>
          <input
            type="text"
            name="propTier"
            value={config.propTier}
            onChange={handleChange}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-[10px]"
          />
        </div>
      </div>

      <button
        onClick={() => onSave(config)}
        className="w-full py-2 bg-orange-500 text-white rounded-xl text-xs font-black hover:bg-orange-600 transition-colors shadow-lg shadow-orange-100"
      >
        設定を保存して接続
      </button>
      <p className="text-[9px] text-slate-400 leading-tight">
        ※プロパティ名はHubSpotの設定＞プロパティから確認できる「内部名」を入力してください。
      </p>
    </div>
  );
};

export default HubSpotSettings;
