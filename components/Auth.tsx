import React, { useState } from 'react';
import { User } from '../types';
import { TrendingUp, Mail, Lock, User as UserIcon, ArrowRight } from 'lucide-react';
// Import Firebase auth for future integration
import { auth } from '../services/firebase-config';

interface AuthProps {
  onAuthSuccess: (user: User) => void;
}

const Auth: React.FC<AuthProps> = ({ onAuthSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    /* 
       Firebase Auth Integration Placeholder:
       To use real Firebase Auth, you would use:
       import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
       
       if (isLogin) {
         await signInWithEmailAndPassword(auth, formData.email, formData.password);
       } else {
         await createUserWithEmailAndPassword(auth, formData.email, formData.password);
       }
    */
    // Simulate Firebase storage (keeping current simulation for ease of use)
    const users = JSON.parse(localStorage.getItem('aureos_registered_users') || '[]');

    if (isLogin) {
      const existingUser = users.find((u: any) => u.email === formData.email && u.password === formData.password);
      if (existingUser) {
        onAuthSuccess({ id: existingUser.id, name: existingUser.name, email: existingUser.email });
      } else {
        alert('Invalid credentials');
      }
    } else {
      const newUser = { id: Date.now().toString(), ...formData };
      localStorage.setItem('aureos_registered_users', JSON.stringify([...users, newUser]));
      onAuthSuccess({ id: newUser.id, name: newUser.name, email: newUser.email });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-amber-500 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-600 rounded-full blur-[150px]"></div>
      </div>

      <div className="w-full max-w-md z-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl mb-4">
            <TrendingUp className="text-amber-500 w-10 h-10" />
          </div>
          <h1 className="heading-font text-4xl font-bold text-white mb-2">AUREOS QUANT</h1>
          <p className="text-slate-400">Institutional grade portfolio analytics for everyone.</p>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLogin && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                  <UserIcon size={16} /> Full Name
                </label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                <Mail size={16} /> Email Address
              </label>
              <input
                type="email"
                required
                className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                placeholder="name@gmail.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                <Lock size={16} /> Password
              </label>
              <input
                type="password"
                required
                className="w-full bg-slate-950/50 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {isLogin ? 'Sign In' : 'Create Account'}
              <ArrowRight size={20} />
            </button>
          </form>

          <div className="mt-8 text-center pt-6 border-t border-slate-800">
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-amber-500 hover:text-amber-400 text-sm font-medium transition-colors"
            >
              {isLogin ? "New here? Create an account" : "Already have an account? Sign In"}
            </button>
          </div>
        </div>

        <p className="mt-8 text-center text-slate-500 text-xs">
          Aureos Quant uses end-to-end encrypted analytical frameworks.
        </p>
      </div>
    </div>
  );
};

export default Auth;
