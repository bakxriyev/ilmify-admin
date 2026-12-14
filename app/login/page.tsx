
'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Phone,
  Lock,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle,
  Shield,
  Mail,
  MessageCircle,
  Ban,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { adminApi } from '@/services/adminApi';

const IlmifyLogo = ({ size = 48 }: { size?: number }) => (
  <img
    src="/logo.jpg"
    alt="ILMIFY LOGO"
    width={size}
    height={size}
    style={{ objectFit: 'contain' }}
  />
);

export default function LoginPage() {
  const router = useRouter();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showDeactivationModal, setShowDeactivationModal] =
    useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const loadingRef = useRef(false);

  // Telefon raqamidan faqat raqamlarni olish.
  // Input ichida hech qanday avtomatik probel qo'shilmaydi.
  const cleanPhone = (value: string): string => {
    let digits = value.replace(/\D/g, '');

    if (digits.startsWith('998')) {
      digits = digits.slice(3);
    }

    return digits.slice(0, 9);
  };

  // API uchun telefon raqamini tayyorlash.
  const preparePhone = (value: string): string => {
    const digits = value.replace(/\D/g, '');

    if (digits.startsWith('998') && digits.length === 12) {
      return `+${digits}`;
    }

    return `+998${digits.slice(-9)}`;
  };

  // Mount
  useEffect(() => {
    const keys = [
      'access_token',
      'refresh_token',
      'admin',
      'teacher',
    ];

    keys.forEach((key) => localStorage.removeItem(key));

    const saved = localStorage.getItem('rememberedPhone');

    if (saved) {
      setPhone(cleanPhone(saved));
      setRememberMe(true);
    }

    setMounted(true);

    return () => {
      setMounted(false);
    };
  }, []);

  // Video background
  useEffect(() => {
    const video = videoRef.current;

    if (!video) return;

    video.playbackRate = 0.85;
    video.play().catch(() => {});
  }, []);

  // Auth check
  useEffect(() => {
    const token = localStorage.getItem('access_token');

    if (token && localStorage.getItem('admin')) {
      router.replace('/dashboard');
    } else if (token && localStorage.getItem('teacher')) {
      router.replace('/teachers');
    }
  }, [router]);

  // Phone change
  const handlePhoneChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;
    const cleaned = cleanPhone(value);

    setPhone(cleaned);
    setError(null);
  };

  // Password change
  const handlePasswordChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setPassword(e.target.value);
    setError(null);
  };

  // Login
  const handleLogin = useCallback(
    async (e?: React.FormEvent<HTMLFormElement> | KeyboardEvent) => {
      e?.preventDefault();

      if (loadingRef.current) return;

      if (!phone.trim()) {
        setError("Iltimos, telefon raqamini kiriting");
        phoneRef.current?.focus();
        return;
      }

      if (!password.trim()) {
        setError("Iltimos, parolni kiriting");
        return;
      }

      if (phone.replace(/\D/g, '').length !== 9) {
        setError("Telefon raqami noto'g'ri formatda");
        phoneRef.current?.focus();
        return;
      }

      try {
        loadingRef.current = true;
        setLoading(true);
        setError(null);

        const response = await adminApi.login({
          phone_number: preparePhone(phone),
          password,
        });

        localStorage.setItem(
          'access_token',
          response.access_token
        );

        localStorage.setItem(
          'refresh_token',
          response.refresh_token
        );

        localStorage.setItem(
          'admin',
          JSON.stringify(response.admin)
        );

        localStorage.removeItem('teacher');

        if (rememberMe) {
          localStorage.setItem('rememberedPhone', phone);
        } else {
          localStorage.removeItem('rememberedPhone');
        }

        toast.success('Xush kelibsiz!', {
          duration: 2000,
          position: 'top-right',
        });

        router.push('/dashboard');
      } catch (err: any) {
        let msg = "Kirish muvaffaqiyatsiz. Qayta urinib ko'ring.";

        if (err.response?.data?.message) {
          msg = err.response.data.message;
        } else if (err.response?.data?.error) {
          msg = err.response.data.error;
        } else if (err.message) {
          msg = err.message;
        }

        setError(msg);

        if (
          msg.includes('faol emas') ||
          msg.includes('bloklangan')
        ) {
          setShowDeactivationModal(true);
        } else if (!msg.toLowerCase().includes('topilmadi')) {
          toast.error(msg, {
            duration: 3000,
            position: 'top-right',
          });
        }

        [
          'access_token',
          'refresh_token',
          'admin',
          'teacher',
        ].forEach((key) => localStorage.removeItem(key));
      } finally {
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [phone, password, rememberMe, router]
  );

  // Enter key
  useEffect(() => {
    const handleEnter = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !loadingRef.current) {
        const target = e.target as HTMLElement;

        if (target.tagName === 'BUTTON') return;

        handleLogin(e);
      }
    };

    window.addEventListener('keydown', handleEnter);

    return () => {
      window.removeEventListener('keydown', handleEnter);
    };
  }, [handleLogin]);

  return (
    <div className="ilmify-root">

      {/* Video Background */}
      <div className="video-bg">
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          className="video-el"
        >
          <source src="/bg.mp4" type="video/mp4" />
          <source src="/bg.webm" type="video/webm" />
        </video>

        <div className="video-overlay" />
        <div className="video-vignette" />
      </div>

      {/* Particles */}
      <div className="particles" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className={`particle particle-${i % 6}`}
          />
        ))}
      </div>

      {/* Main */}
      <main className="login-main">

        {/* Brand */}
        <div className={`brand-header ${mounted ? 'brand-in' : ''}`}>
          <div className="">
            <IlmifyLogo size={200} />
          </div>

          

        
        </div>

        {/* Login Card */}
        <div className={`login-card ${mounted ? 'card-in' : ''}`}>
          <div className="card-accent-line" />

          <div className="card-inner">

            <div className="card-heading">
              <h2 className="card-title">Tizimga Kirish</h2>
              <p className="card-subtitle">
                Admin hisob ma'lumotlaringizni kiriting
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="error-alert">
                <AlertCircle size={16} className="error-icon" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={handleLogin}
              className="login-form"
              noValidate
            >

              {/* Phone */}
              <div className="field-group">
                <label htmlFor="phone" className="field-label">
                  <Phone size={14} />
                  Telefon Raqami
                </label>

                <div className="input-wrap">
                  <span className="input-prefix">+998</span>

                  <input
                    ref={phoneRef}
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    className="ilmify-input phone-input"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="90 123 45 67"
                    disabled={loading}
                    maxLength={9}
                    required
                  />
                </div>

                <p className="field-hint">
                  <CheckCircle size={11} className="hint-icon" />
                  +998 kodsiz kiriting
                </p>
              </div>

              {/* Password */}
              <div className="field-group">
                <label htmlFor="password" className="field-label">
                  <Lock size={14} />
                  Parol
                </label>

                <div className="input-wrap">
                  <Lock
                    size={16}
                    className="input-icon-left"
                  />

                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="ilmify-input password-input"
                    value={password}
                    onChange={handlePasswordChange}
                    placeholder="••••••••"
                    disabled={loading}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    className="eye-btn"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    aria-label={
                      showPassword
                        ? 'Parolni yashirish'
                        : "Parolni ko'rsatish"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember me */}
              <div className="remember-row">
                <button
                  type="button"
                  className={`checkbox ${rememberMe ? 'checked' : ''}`}
                  onClick={() =>
                    setRememberMe((prev) => !prev)
                  }
                  disabled={loading}
                  aria-checked={rememberMe}
                  role="checkbox"
                  aria-label="Eslab qolish"
                >
                  {rememberMe && (
                    <svg
                      viewBox="0 0 12 12"
                      fill="none"
                      className="check-svg"
                    >
                      <path
                        d="M2 6L5 9L10 3"
                        stroke="white"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>

                <span
                  className="remember-label"
                  onClick={() =>
                    setRememberMe((prev) => !prev)
                  }
                >
                  Eslab qolish
                </span>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className={`submit-btn ${loading ? 'loading' : ''}`}
                disabled={
                  loading ||
                  phone.length !== 9 ||
                  !password.trim()
                }
              >
                {loading ? (
                  <>
                    <span className="spinner" />
                    <span>Kirish amalga oshirilmoqda…</span>
                  </>
                ) : (
                  <>
                    <Shield size={17} />
                    <span>Tizimga Kirish</span>
                  </>
                )}
              </button>
            </form>

           

          </div>
        </div>

        {/* Contact */}
        <div
          className={`contact-section ${
            mounted ? 'contact-in' : ''
          }`}
        >
          <button
            className="contact-toggle"
            onClick={() => setShowContact((prev) => !prev)}
            type="button"
          >
            <MessageCircle size={14} />
            {showContact
              ? 'Yopish'
              : "Muammo bormi? Biz bilan bog'laning"}
          </button>

          {showContact && (
            <div className="contact-panel">
              <p className="contact-title">Texnik yordam</p>

              <a
                href="tel:+998901234567"
                className="contact-link"
              >
                <Phone size={14} />
                +998 95 454 69 39
              </a>

              

              <a
                href="https://t.me/ilmify_admin"
                target="_blank"
                rel="noopener noreferrer"
                className="contact-link"
              >
                <MessageCircle size={14} />
                @ilmify_admin
              </a>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className={`footer-note ${mounted ? 'footer-in' : ''}`}>
          © 2026 Ilmify Edu. Barcha huquqlar himoyalangan. • v2.0
        </p>

      </main>

      {/* Deactivation Modal */}
      <Dialog
        open={showDeactivationModal}
        onOpenChange={setShowDeactivationModal}
      >
        <DialogContent className="max-w-sm bg-white rounded-xl shadow-2xl border-0">
          <DialogHeader>
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Ban className="h-8 w-8 text-red-600" />
            </div>

            <DialogTitle className="text-xl font-bold text-gray-900 text-center">
              Akkauntingiz aktiv holatida emas
            </DialogTitle>

            <DialogDescription className="text-gray-600 text-center">
              Sizning o'quv markazingiz vaqtincha bloklangan.
              Buning sabablari:
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 px-2">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              <p className="font-medium">Sinov muddati tugagan</p>
              <p className="text-xs mt-1">
                7 kunlik BETA rejimi tugagan bo'lishi mumkin
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              <p className="font-medium">Tarif muddati tugagan</p>
              <p className="text-xs mt-1">
                Tanlangan tarifning amal qilish muddati tugagan
              </p>
            </div>

            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm text-purple-800">
              <p className="font-medium">Yechim</p>
              <p className="text-xs mt-1">
                Iltimos, Super Admin bilan bog'lanib,
                tarifni yangilang yoki muddatni uzaytiring
              </p>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <button
              onClick={() => setShowDeactivationModal(false)}
              className="px-6 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium text-sm"
            >
              Tushunarli
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Global CSS */}
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Sora:wght@300;400;600;700&display=swap');

        *, *::before, *::after {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        .ilmify-root {
          min-height: 100vh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Plus Jakarta Sans', sans-serif;
          position: relative;
          overflow: hidden;
          background: #050a14;
        }

        .video-bg {
          position: fixed;
          inset: 0;
          z-index: 0;
          overflow: hidden;
        }

        .video-el {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          filter: saturate(0.7) brightness(0.55);
        }

        .video-overlay {
          position: absolute;
          inset: 0;
          background: rgba(4, 8, 20, 0.65);
          backdrop-filter: brightness(0.85);
        }

        .video-vignette {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at center,
            transparent 40%,
            rgba(4, 8, 20, 0.8) 100%
          );
        }

        .particles {
          position: fixed;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          overflow: hidden;
        }

        .particle {
          position: absolute;
          border-radius: 50%;
          background: rgba(110, 231, 247, 0.12);
          animation: floatUp linear infinite;
        }

        .particle-0 { width:4px;height:4px;left:8%;animation-duration:18s;animation-delay:0s; }
        .particle-1 { width:6px;height:6px;left:17%;animation-duration:24s;animation-delay:3s; }
        .particle-2 { width:3px;height:3px;left:33%;animation-duration:20s;animation-delay:7s; }
        .particle-3 { width:5px;height:5px;left:52%;animation-duration:22s;animation-delay:1s; }
        .particle-4 { width:7px;height:7px;left:68%;animation-duration:19s;animation-delay:5s; }
        .particle-5 { width:4px;height:4px;left:82%;animation-duration:26s;animation-delay:9s; }

        @keyframes floatUp {
          from { transform:translateY(110vh) rotate(0deg);opacity:0; }
          10% { opacity:1; }
          90% { opacity:0.6; }
          to { transform:translateY(-10vh) rotate(360deg);opacity:0; }
        }

        .login-main {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 460px;
          padding: 24px 16px 32px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }

        .brand-header {
          display: flex;
          align-items: center;
          gap: 12px;
          opacity: 0;
          transform: translateY(-24px);
          transition: opacity 0.6s ease, transform 0.6s ease;
        }

        .brand-header.brand-in {
          opacity: 1;
          transform: translateY(0);
        }

        .brand-logo-wrap {
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(110,231,247,0.22);
          border-radius: 14px;
          padding: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          backdrop-filter: blur(8px);
          box-shadow: 0 0 20px rgba(110,231,247,0.12);
        }

        .brand-text {
          display: flex;
          align-items: baseline;
          gap: 3px;
        }

        .brand-name {
          font-family: 'Sora', sans-serif;
          font-size: 28px;
          font-weight: 700;
          color: #fff;
          letter-spacing: -0.5px;
        }

        .brand-tag {
          font-family: 'Sora', sans-serif;
          font-size: 14px;
          font-weight: 600;
          color: #6EE7F7;
          background: rgba(110,231,247,0.12);
          border: 1px solid rgba(110,231,247,0.28);
          border-radius: 6px;
          padding: 1px 7px;
          letter-spacing: 0.5px;
          margin-bottom: 2px;
        }

        .brand-divider {
          width: 1px;
          height: 28px;
          background: rgba(255,255,255,0.2);
          margin: 0 4px;
        }

        .brand-panel-label {
          font-size: 12px;
          font-weight: 500;
          color: rgba(255,255,255,0.55);
          letter-spacing: 0.8px;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .login-card {
          width: 100%;
          background: rgba(10,18,38,0.72);
          border: 1px solid rgba(110,231,247,0.15);
          border-radius: 24px;
          backdrop-filter: blur(24px) saturate(1.4);
          box-shadow: 0 8px 48px rgba(0,0,0,0.55),
            0 1px 0 rgba(255,255,255,0.04) inset,
            0 0 60px rgba(59,130,246,0.08);
          overflow: hidden;
          opacity: 0;
          transform: translateY(32px) scale(0.97);
          transition: opacity 0.7s cubic-bezier(0.22,1,0.36,1),
            transform 0.7s cubic-bezier(0.22,1,0.36,1);
          position: relative;
        }

        .login-card.card-in {
          opacity: 1;
          transform: translateY(0) scale(1);
        }

        .card-accent-line {
          height: 3px;
          background: linear-gradient(90deg,transparent,#6EE7F7,#3B82F6,#6EE7F7,transparent);
          background-size: 200% 100%;
          animation: accentSlide 4s linear infinite;
        }

        @keyframes accentSlide {
          0% { background-position:200% 0; }
          100% { background-position:-200% 0; }
        }

        .card-inner {
          padding: 36px 36px 32px;
        }

        @media(max-width:480px) {
          .card-inner { padding:28px 22px 24px; }
          .brand-panel-label { font-size:10px; }
          .brand-name { font-size:24px; }
        }

        .card-heading { margin-bottom:28px; }

        .card-title {
          font-family:'Sora',sans-serif;
          font-size:22px;
          font-weight:700;
          color:#fff;
          margin-bottom:6px;
        }

        .card-subtitle {
          font-size:13.5px;
          color:rgba(255,255,255,0.45);
        }

        .error-alert {
          display:flex;
          align-items:flex-start;
          gap:10px;
          padding:12px 16px;
          background:rgba(239,68,68,0.12);
          border:1px solid rgba(239,68,68,0.35);
          border-radius:12px;
          color:#fca5a5;
          font-size:13px;
          margin-bottom:20px;
          animation:shake 0.4s ease;
        }

        .error-icon { flex-shrink:0; }

        @keyframes shake {
          0%,100% { transform:translateX(0); }
          20%,60% { transform:translateX(-5px); }
          40%,80% { transform:translateX(5px); }
        }

        .login-form {
          display:flex;
          flex-direction:column;
          gap:20px;
        }

        .field-group {
          display:flex;
          flex-direction:column;
          gap:7px;
        }

        .field-label {
          display:flex;
          align-items:center;
          gap:6px;
          font-size:12.5px;
          font-weight:600;
          color:rgba(255,255,255,0.6);
          text-transform:uppercase;
        }

        .input-wrap { position:relative; }

        .ilmify-input {
          width:100%;
          height:52px;
          background:rgba(255,255,255,0.06);
          border:1.5px solid rgba(255,255,255,0.1);
          border-radius:12px;
          color:#fff;
          font-size:15px;
          font-family:'Plus Jakarta Sans',sans-serif;
          font-weight:500;
          outline:none;
          transition:border-color 0.25s,background 0.25s,box-shadow 0.25s;
          appearance:none;
          user-select:text;
          -webkit-user-select:text;
          touch-action:manipulation;
        }

        .ilmify-input::placeholder {
          color:rgba(255,255,255,0.25);
        }

        .ilmify-input:focus {
          border-color:#6EE7F7;
          background:rgba(110,231,247,0.06);
          box-shadow:0 0 0 3px rgba(110,231,247,0.12);
        }

        .ilmify-input:disabled {
          opacity:0.5;
          cursor:not-allowed;
        }

        .input-prefix {
          position:absolute;
          left:16px;
          top:50%;
          transform:translateY(-50%);
          font-size:14px;
          font-weight:600;
          color:rgba(255,255,255,0.4);
          pointer-events:none;
          z-index:1;
        }

        .phone-input {
          padding:0 16px 0 60px;
          caret-color:#6EE7F7;
        }

        .input-icon-left {
          position:absolute;
          left:16px;
          top:50%;
          transform:translateY(-50%);
          color:rgba(255,255,255,0.3);
          pointer-events:none;
        }

        .password-input { padding:0 48px 0 46px; }

        .eye-btn {
          position:absolute;
          right:14px;
          top:50%;
          transform:translateY(-50%);
          background:none;
          border:none;
          cursor:pointer;
          color:rgba(255,255,255,0.35);
          padding:4px;
          display:flex;
          align-items:center;
        }

        .eye-btn:hover { color:#6EE7F7; }

        .field-hint {
          display:flex;
          align-items:center;
          gap:5px;
          font-size:11px;
          color:rgba(255,255,255,0.3);
        }

        .hint-icon { color:#34d399; }

        .remember-row {
          display:flex;
          align-items:center;
          gap:10px;
          margin-top:-4px;
        }

        .checkbox {
          width:22px;
          height:22px;
          border-radius:7px;
          border:1.5px solid rgba(255,255,255,0.2);
          background:rgba(255,255,255,0.05);
          cursor:pointer;
          display:flex;
          align-items:center;
          justify-content:center;
          flex-shrink:0;
        }

        .checkbox.checked {
          background:linear-gradient(135deg,#6EE7F7,#3B82F6);
          border-color:transparent;
        }

        .check-svg { width:12px;height:12px; }

        .remember-label {
          font-size:13px;
          color:rgba(255,255,255,0.55);
          cursor:pointer;
          user-select:none;
        }

        .submit-btn {
          width:100%;
          height:54px;
          display:flex;
          align-items:center;
          justify-content:center;
          gap:10px;
          background:linear-gradient(135deg,#6EE7F7 0%,#3B82F6 60%,#2563EB 100%);
          color:#fff;
          font-family:'Sora',sans-serif;
          font-size:15px;
          font-weight:700;
          border:none;
          border-radius:14px;
          cursor:pointer;
          transition:transform 0.2s,box-shadow 0.2s,opacity 0.2s;
          box-shadow:0 4px 24px rgba(59,130,246,0.4);
          margin-top:4px;
        }

        .submit-btn:hover:not(:disabled) {
          transform:translateY(-2px);
          box-shadow:0 8px 32px rgba(59,130,246,0.55);
        }

        .submit-btn:disabled {
          opacity:0.45;
          cursor:not-allowed;
          box-shadow:none;
        }

        .spinner {
          width:18px;
          height:18px;
          border-radius:50%;
          border:2.5px solid rgba(255,255,255,0.3);
          border-top-color:#fff;
          animation:spin 0.7s linear infinite;
        }

        @keyframes spin {
          to { transform:rotate(360deg); }
        }

        .ssl-badge {
          display:flex;
          align-items:center;
          justify-content:center;
          gap:7px;
          margin-top:20px;
          font-size:12px;
          color:rgba(255,255,255,0.3);
          background:rgba(255,255,255,0.04);
          border:1px solid rgba(255,255,255,0.07);
          border-radius:100px;
          padding:7px 18px;
        }

        .ssl-icon { color:#34d399; }

        .contact-section {
          width:100%;
          display:flex;
          flex-direction:column;
          align-items:center;
          opacity:0;
          transition:opacity 0.7s ease 0.5s;
        }

        .contact-section.contact-in { opacity:1; }

        .contact-toggle {
          display:flex;
          align-items:center;
          gap:7px;
          background:none;
          border:none;
          cursor:pointer;
          font-size:13px;
          color:rgba(255,255,255,0.38);
          font-family:'Plus Jakarta Sans',sans-serif;
          padding:6px 12px;
        }

        .contact-toggle:hover { color:#6EE7F7; }

        .contact-panel {
          width:100%;
          margin-top:12px;
          background:rgba(10,18,38,0.7);
          border:1px solid rgba(110,231,247,0.14);
          border-radius:16px;
          padding:20px 24px;
          backdrop-filter:blur(16px);
          display:flex;
          flex-direction:column;
          gap:12px;
          animation:slideDown 0.3s ease;
        }

        @keyframes slideDown {
          from { opacity:0;transform:translateY(-8px); }
          to { opacity:1;transform:translateY(0); }
        }

        .contact-title {
          font-size:12px;
          font-weight:700;
          text-transform:uppercase;
          color:rgba(255,255,255,0.35);
        }

        .contact-link {
          display:flex;
          align-items:center;
          gap:10px;
          font-size:14px;
          color:rgba(255,255,255,0.6);
          text-decoration:none;
          padding:8px 12px;
          border-radius:10px;
        }

        .contact-link:hover {
          background:rgba(110,231,247,0.08);
          color:#6EE7F7;
        }

        .footer-note {
          font-size:11.5px;
          color:rgba(255,255,255,0.22);
          text-align:center;
          opacity:0;
          transition:opacity 0.8s ease 0.7s;
        }

        .footer-note.footer-in { opacity:1; }

        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-track { background:#0a0f1a; }
        ::-webkit-scrollbar-thumb {
          background:linear-gradient(#6EE7F7,#3B82F6);
          border-radius:10px;
        }
      `}</style>
    </div>
  );
}
