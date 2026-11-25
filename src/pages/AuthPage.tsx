import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, LogIn, UserPlus, MailCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { isFrontendSupabaseConfigured, supabase } from '../lib/supabase.ts';

export function AuthPage() {
  const { setSession, syncSupabaseSession, notify } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Sundargarh');
  const [pincode, setPincode] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);

    try {
      if (isFrontendSupabaseConfigured && supabase) {
        if (mode === 'register') {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email: email.trim().toLowerCase(),
            password,
            options: {
              data: {
                full_name: name.trim(),
                phone: phone.trim(),
                address: address.trim(),
                city: city.trim() || 'Sundargarh',
                pincode: pincode.trim(),
              },
            },
          });
          if (signUpError) {
            throw new Error(signUpError.message);
          }

          if (!data.session) {
            setInfoMsg(
              'Account created! Please open the confirmation link sent to your email inbox, then sign in here to view your bookings and orders.'
            );
            setMode('login');
            setPassword('');
            notify('Verification email sent. Check your inbox to confirm your account.', 'info');
            return;
          }

          const synced = await syncSupabaseSession(data.session.access_token, {
            name: name.trim(),
            phone: phone.trim(),
            address: address.trim(),
            city: city.trim() || 'Sundargarh',
            pincode: pincode.trim(),
          });
          if (!synced) {
            throw new Error('Account created, but profile sync failed. Please sign in again.');
          }
          notify('Customer account created.', 'success');
          navigate(synced.role === 'ADMIN' ? '/admin' : '/account');
          return;
        } else {
          const { data, error: signInError } = await supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
          });
          if (signInError) {
            throw new Error(signInError.message);
          }
          if (!data.session?.access_token) {
            throw new Error('Could not establish session. Verify your email first if required.');
          }
          const synced = await syncSupabaseSession(data.session.access_token);
          if (!synced) {
            throw new Error('Failed to load customer profile.');
          }
          notify('Signed in successfully.', 'success');
          navigate(synced.role === 'ADMIN' ? '/admin' : '/account');
          return;
        }
      }

      // Fallback local auth only when Supabase is not configured in environment
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, phone, address, city, pincode, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      setSession(data.token, data.user);
      notify(
        mode === 'login' ? 'Signed in successfully.' : 'Customer account created.',
        'success'
      );
      navigate(data.user.role === 'ADMIN' ? '/admin' : '/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20 space-y-6">
      <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Customer Account
          </p>
          <h1 className="font-display text-2xl font-bold text-[#F4F5F7]">
            {mode === 'login' ? 'Sign In to Your Account' : 'Create Customer Account'}
          </h1>
          <p className="text-xs text-[#868F9B]">
            Track fabrication bookings, monitor delivery dates, and view your order history.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0C0E] border border-[#262A32]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              mode === 'login'
                ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setInfoMsg('');
            }}
            className={`py-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              mode === 'register'
                ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
            }`}
          >
            Register
          </button>
        </div>

        {infoMsg && (
          <div className="p-3.5 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/40 text-xs text-[#F4F5F7] flex items-start gap-2.5">
            <MailCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                  Delivery Address (Optional)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Locality, Street, Landmark"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                    City / District
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                    PIN Code
                  </label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="770001"
                    className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] font-mono focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] disabled:opacity-50 cursor-pointer"
          >
            {mode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>
      </div>

      <div className="bg-[#121418] border border-[#262A32] rounded-xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shield className="w-4 h-4 text-[#D4AF37]" />
          <span className="text-xs text-[#B8BFC9]">Are you the shop owner?</span>
        </div>
        <Link
          to="/admin"
          className="text-xs font-semibold text-[#D4AF37] hover:underline"
        >
          Owner Admin Login →
        </Link>
      </div>
    </div>
  );
}
