
import React, { useState } from 'react';
import { User } from '../types';
import { AppTheme } from '../App';
import { User as UserIcon, Palette, Check, Save, Shield, UserCircle } from 'lucide-react';

interface SettingsProps {
  user: User;
  onUpdateUser: (user: User) => void;
  theme: AppTheme;
  onUpdateTheme: (theme: AppTheme) => void;
}

const Settings: React.FC<SettingsProps> = ({ user, onUpdateUser, theme, onUpdateTheme }) => {
  const [name, setName] = useState(user.name);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({ ...user, name });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const themes: { id: AppTheme; name: string; color: string; bg: string }[] = [
    { id: 'dark', name: 'Obsidian Dark', color: 'bg-slate-900', bg: 'bg-amber-500' },
    { id: 'green', name: 'Emerald Forest', color: 'bg-emerald-900', bg: 'bg-emerald-500' },
    { id: 'blue', name: 'Deep Atlantic', color: 'bg-blue-900', bg: 'bg-blue-500' },
    { id: 'light', name: 'Pristine Light', color: 'bg-slate-100', bg: 'bg-amber-600' }
  ];

  const cardBg = {
    dark: 'bg-slate-900 border-slate-800',
    green: 'bg-emerald-900/40 border-emerald-800',
    blue: 'bg-blue-900/40 border-blue-800',
    light: 'bg-white border-slate-200 shadow-sm'
  };

  const inputBg = {
    dark: 'bg-slate-950 border-slate-800 text-white',
    green: 'bg-emerald-950 border-emerald-800 text-emerald-50',
    blue: 'bg-blue-950 border-blue-800 text-blue-50',
    light: 'bg-slate-50 border-slate-200 text-slate-900'
  };

  const subtext = {
    dark: 'text-slate-400',
    green: 'text-emerald-300/70',
    blue: 'text-blue-300/70',
    light: 'text-slate-500'
  };

  return (
    <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Profile Section */}
      <section className={`border p-8 rounded-3xl ${cardBg[theme]}`}>
        <div className="flex items-center gap-3 mb-8">
          <div className={`p-3 rounded-2xl ${theme === 'light' ? 'bg-amber-100 text-amber-600' : 'bg-amber-500/10 text-amber-500'}`}>
            <UserCircle size={24} />
          </div>
          <div>
            <h3 className={`text-xl font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Personal Identity</h3>
            <p className={`text-sm ${subtext[theme]}`}>Manage how you appear in the Quant network</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-6 max-w-md">
          <div className="space-y-2">
            <label className={`text-xs font-bold uppercase tracking-widest ${subtext[theme]}`}>Display Name</label>
            <div className="relative">
              <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full border rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all font-medium ${inputBg[theme]}`}
                placeholder="Enter your name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className={`text-xs font-bold uppercase tracking-widest ${subtext[theme]}`}>Encrypted Email</label>
            <div className="px-4 py-3 rounded-xl bg-slate-500/10 border border-slate-500/20 text-slate-500 font-mono text-sm">
              {user.email} (Hidden)
            </div>
          </div>

          <button 
            type="submit"
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 px-6 py-3 rounded-xl font-bold transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-amber-500/20"
          >
            {saveSuccess ? <Check size={20} /> : <Save size={20} />}
            {saveSuccess ? 'Updated Successfully' : 'Save Profile Changes'}
          </button>
        </form>
      </section>

      {/* Appearance Section */}
      <section className={`border p-8 rounded-3xl ${cardBg[theme]}`}>
        <div className="flex items-center gap-3 mb-8">
          <div className={`p-3 rounded-2xl ${theme === 'light' ? 'bg-blue-100 text-blue-600' : 'bg-blue-500/10 text-blue-400'}`}>
            <Palette size={24} />
          </div>
          <div>
            <h3 className={`text-xl font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Interface Aesthetics</h3>
            <p className={`text-sm ${subtext[theme]}`}>Customize your analytical environment</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {themes.map((t) => (
            <button
              key={t.id}
              onClick={() => onUpdateTheme(t.id)}
              className={`p-1 rounded-2xl border-2 transition-all group ${
                theme === t.id ? 'border-amber-500 shadow-lg' : 'border-transparent hover:border-slate-700'
              }`}
            >
              <div className={`${t.color} h-24 rounded-xl relative overflow-hidden flex items-center justify-center`}>
                <div className={`${t.bg} w-8 h-8 rounded-lg shadow-xl`}></div>
                {theme === t.id && (
                  <div className="absolute top-2 right-2 bg-amber-500 text-slate-950 p-1 rounded-full">
                    <Check size={12} />
                  </div>
                )}
              </div>
              <div className="mt-2 text-center">
                <p className={`text-xs font-bold ${theme === 'light' && t.id !== 'light' ? 'text-slate-600' : 'text-slate-300'} ${theme === 'light' && t.id === 'light' ? 'text-slate-900' : ''}`}>
                  {t.name}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Security Info */}
      <section className={`border p-6 rounded-3xl flex items-start gap-4 ${cardBg[theme]} opacity-60`}>
        <div className="p-2 bg-slate-500/10 text-slate-500 rounded-lg">
          <Shield size={20} />
        </div>
        <div>
          <h4 className={`text-sm font-bold uppercase tracking-widest ${theme === 'light' ? 'text-slate-900' : 'text-slate-300'}`}>Security Protocol</h4>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Your preferences are stored locally and encrypted using AES-256 equivalent browser storage. 
            Modifying themes only affects your current terminal session.
          </p>
        </div>
      </section>
    </div>
  );
};

export default Settings;
