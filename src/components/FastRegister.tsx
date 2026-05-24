import { useState, FormEvent } from 'react';
import { signInAnonymously } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile } from '../types';
import { Sparkles, Dice5, User } from 'lucide-react';
import { motion } from 'motion/react';

const SUGGESTED_AVATARS = ['🎩', '🏎️', '🐕', '🚢', '🦖', '😼', '🦊', '🐼', '🦉', '🦁', '🛸', '👾', '👑', '💎', '🔥', '🎨'];
const RANDOM_NICKNAMES = [
  'Акула Бизнеса', 'Крупный Магнат', 'Король Отелей', 'Удачливый Игрок', 'Инвестор Арбата',
  'Рокфеллер', 'Деревянный Фигурист', 'Генератор Дублей', 'Золотой Кубик', 'Рантье Сретенки',
  'Синдикат', 'Банкир Тверской', 'Монополист', 'Хозяин Тюрьмы', 'Миллионер', 'Прораб Остоженки'
];

interface FastRegisterProps {
  onRegisterComplete: (profile: UserProfile | null) => void;
}

export default function FastRegister({ onRegisterComplete }: FastRegisterProps) {
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState('🏎️');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleRollRandomNickname = () => {
    const randomName = RANDOM_NICKNAMES[Math.floor(Math.random() * RANDOM_NICKNAMES.length)];
    const randomSuffix = Math.floor(Math.random() * 900 + 100);
    setNickname(`${randomName} #${randomSuffix}`);
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    const finalNickname = nickname.trim() || 'Гость ' + Math.floor(Math.random() * 9000 + 1000);
    
    setLoading(true);
    setErrorMessage('');

    try {
      // 1. Firebase auth anonymous sign-in
      const credentials = await signInAnonymously(auth);
      const user = credentials.user;

      if (!user) {
        throw new Error('Не удалось выполнить анонимный вход в Firebase Auth');
      }

      // 2. Setup user profile
      const newProfile: any = {
        uid: user.uid,
        nickname: finalNickname,
        avatarUrl: avatar,
        selectedToken: 'car',
        unlockedTokens: ['car'],
        stats: {
          gamesPlayed: 0,
          gamesWon: 0,
          totalEarnings: 0
        },
        achievements: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const userPath = `users/${user.uid}`;
      try {
        await setDoc(doc(db, 'users', user.uid), newProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      // Conversion of firestore timestamp representations is handled gracefully in parent
      onRegisterComplete({
        ...newProfile,
        createdAt: new Date(),
        updatedAt: new Date()
      });

    } catch (err: any) {
      console.error('Registration failed:', err);
      if (err.code === 'auth/admin-restricted-operation' || String(err.message || '').includes('auth/admin-restricted-operation')) {
        setErrorMessage('ADMIN_RESTRICTED_OPERATION');
      } else {
        setErrorMessage(err.message || 'Ошибка регистрации. Пожалуйста, попробуйте еще раз.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="register-container-root" className="max-w-md w-full mx-auto p-8 rounded-3xl bg-slate-900/90 border border-white/10 shadow-2xl backdrop-blur-md relative overflow-hidden">
      
      {/* Visual background gradient accents */}
      <div id="bg-spotlight" className="absolute -top-24 -left-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div id="bg-spotlight-alt" className="absolute -bottom-24 -right-24 w-48 h-48 bg-indigo-505/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header section with icon logo */}
      <div id="register-header" className="text-center mb-8 relative z-10">
        <div className="inline-flex items-center justify-center p-4 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 text-indigo-400 mb-4 shadow-inner">
          <Sparkles className="w-8 h-8 animate-pulse text-indigo-400" />
        </div>
        <h1 className="font-sans font-bold text-2xl text-slate-100 tracking-tight leading-none mb-2 uppercase italic">
          MONOPOLY <span className="text-indigo-400">ELITE</span>
        </h1>
        <p className="text-xs font-mono text-slate-400 tracking-wider">
          БЫСТРЫЙ ВХОД В ИГРУ
        </p>
      </div>

      <form id="register-form" onSubmit={handleRegister} className="space-y-6 relative z-10">
        {/* Username input with randomize button */}
        <div id="form-username-field" className="space-y-2">
          <label className="block text-xs font-mono text-slate-400 tracking-wide uppercase">
            Игровой Никнейм
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                id="input-nickname"
                type="text"
                placeholder="Введи имя или сгенерируй..."
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={24}
                className="w-full bg-slate-950/80 border border-white/10 text-slate-200 pl-10 pr-4 py-3 rounded-xl focus:border-indigo-500/50 focus:outline-none transition-all placeholder:text-slate-600 font-sans font-medium text-sm"
              />
            </div>
            <button
              id="btn-roll-nickname"
              type="button"
              onClick={handleRollRandomNickname}
              className="px-3.5 py-3 rounded-xl bg-white/5 hover:bg-[#16181d] hover:text-indigo-400 text-slate-300 border border-white/5 transition"
              title="Случайный никнейм"
            >
              <Dice5 className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Avatar custom grids selectors */}
        <div id="form-avatar-picker-field" className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="block text-xs font-mono text-slate-400 tracking-wide uppercase">
              Выбор Аватарки
            </label>
            <span className="text-2xl font-sans" id="avatar-current-preview">{avatar}</span>
          </div>
          <div className="grid grid-cols-8 gap-2 bg-slate-950/40 p-3 rounded-2xl border border-white/10">
            {SUGGESTED_AVATARS.map((av) => (
              <button
                id={`btn-avatar-choice-${av}`}
                key={av}
                type="button"
                onClick={() => setAvatar(av)}
                className={`w-10 h-10 flex items-center justify-center text-lg rounded-xl transition ${
                  avatar === av
                    ? 'bg-indigo-500/20 border-2 border-indigo-500 text-slate-100'
                    : 'hover:bg-[#16181d] bg-slate-900 border border-white/5 text-slate-400'
                }`}
              >
                {av}
              </button>
            ))}
          </div>
        </div>

        {/* Selected custom figure summary info */}
        <div id="car-figure-preview" className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-12 h-12 flex items-center justify-center text-3xl bg-slate-900 rounded-xl border border-white/10">
            🏎️
          </div>
          <div>
            <h4 className="text-xs font-mono text-indigo-400 uppercase">Стартовая Фигурка</h4>
            <p className="text-sm font-sans font-semibold text-slate-200">Спортивный Болид</p>
            <p className="text-[10px] text-slate-500 font-sans">Остальные скины можно разблокировать во вкладке Профиль!</p>
          </div>
        </div>

        {/* Error notifications */}
        {errorMessage && (
          errorMessage === 'ADMIN_RESTRICTED_OPERATION' ? (
            <div id="error-alert-admin" className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs font-sans text-left space-y-2">
              <p className="text-amber-400 font-bold flex items-center gap-1">
                ⚠️ Анонимный вход отключен в Firebase Console!
              </p>
              <p className="text-slate-300 leading-relaxed font-sans text-[11px]">
                Для работы быстрого входа необходимо разрешить анонимную аутентификацию в настройках вашего проекта Firebase.
              </p>
              <div className="bg-slate-950/80 p-2.5 rounded-lg border border-white/5 font-mono text-[10px] text-slate-400 space-y-1">
                <p className="font-sans font-bold text-slate-300">Как это исправить:</p>
                <p>1. Перейдите в <strong className="text-indigo-400">Firebase Console</strong> вашего проекта.</p>
                <p>2. Откройте раздел <strong className="text-indigo-400">Build</strong> → <strong className="text-indigo-400">Authentication</strong>.</p>
                <p>3. Вкладка <strong className="text-indigo-400">Sign-in method</strong> → нажмите <strong className="text-indigo-400">Add new provider</strong>.</p>
                <p>4. Выберите провайдер <strong className="text-indigo-400">Anonymous</strong> (Анонимный) и активируйте его.</p>
                <p>5. Нажмите <strong className="text-indigo-400">Save</strong> и обновите эту страницу.</p>
              </div>
            </div>
          ) : (
            <div id="error-alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-sans text-center">
              ⚠️ {errorMessage}
            </div>
          )
        )}

        {/* Submit button */}
        <button
          id="btn-submit-registration"
          type="submit"
          disabled={loading}
          className="w-full py-4 px-6 rounded-2xl font-sans font-bold text-sm tracking-wide bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/15 hover:shadow-indigo-500/20 disabled:opacity-50 transition active:scale-[0.98] cursor-pointer"
        >
          {loading ? 'ЗАГРУЗКА И ВХОД...' : 'СОЗДАТЬ ПРОФИЛЬ И ВОЙТИ'}
        </button>
      </form>
    </div>
  );
}
