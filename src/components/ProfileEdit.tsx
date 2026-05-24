import { useState } from 'react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, ALL_ACHIEVEMENTS, TOKEN_SKINS } from '../types';
import { User, Award, Shield, Check, Lock, Edit2, CheckCircle2 } from 'lucide-react';

interface ProfileEditProps {
  profile: UserProfile;
  onProfileUpdate: (updatedProfile: UserProfile) => void;
  onClose?: () => void;
}

const AVATAR_POOL = ['🎩', '🏎️', '🐕', '🚢', '🦖', '😼', '🦊', '🐼', '🦉', '🦁', '🛸', '👾', '👑', '💎', '🔥', '🎨', '💼', '🚀', '🌟', '🍭'];

export default function ProfileEdit({ profile, onProfileUpdate, onClose }: ProfileEditProps) {
  const [editingName, setEditingName] = useState(false);
  const [nickname, setNickname] = useState(profile.nickname);
  const [avatar, setAvatar] = useState(profile.avatarUrl);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Auto-unlock token skins based on lifetime stats earnings
  const cumulativeEarnings = profile.stats?.totalEarnings || 0;

  const handleSaveBasicProfile = async () => {
    if (!nickname.trim()) {
      setErrorMsg('Никнейм не может быть пустым');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const userRef = doc(db, 'users', profile.uid);
      const updatedData = {
        nickname: nickname.trim(),
        avatarUrl: avatar,
        updatedAt: serverTimestamp()
      };

      try {
        await updateDoc(userRef, updatedData);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
      }

      onProfileUpdate({
        ...profile,
        nickname: nickname.trim(),
        avatarUrl: avatar,
        updatedAt: new Date()
      });

      setSuccessMsg('Профиль успешно обновлен!');
      setEditingName(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      console.error('Error saving profile:', err);
      setErrorMsg(err.message || 'Ошибка обновления профиля');
    } finally {
      setLoading(false);
    }
  };

  const handleEquipToken = async (tokenId: string) => {
    // Check if unlocked (either already in unlocked list, or qualifies by cumulative earnings)
    const tokenInfo = TOKEN_SKINS.find(s => s.id === tokenId);
    if (!tokenInfo) return;

    const isUnlocked = profile.unlockedTokens.includes(tokenId) || cumulativeEarnings >= tokenInfo.cost;

    if (!isUnlocked) {
      setErrorMsg(`Для разблокировки этой фигурки необходимо заработать $${tokenInfo.cost} за всю игру!`);
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const userRef = doc(db, 'users', profile.uid);
      
      // Update local unlocked list if not already present
      const newUnlocked = [...profile.unlockedTokens];
      if (!newUnlocked.includes(tokenId)) {
        newUnlocked.push(tokenId);
      }

      const updatedData = {
        selectedToken: tokenId,
        unlockedTokens: newUnlocked,
        updatedAt: serverTimestamp()
      };

      try {
        await updateDoc(userRef, updatedData);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
      }

      onProfileUpdate({
        ...profile,
        selectedToken: tokenId,
        unlockedTokens: newUnlocked,
        updatedAt: new Date()
      });

      setSuccessMsg(`Фигурка ${tokenInfo.name} спешно установлена!`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      console.error('Error equipping skin:', err);
      setErrorMsg(err.message || 'Ошибка смены фигурки');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="profile-panel-modal" className="w-full max-w-4xl mx-auto p-4 md:p-8 rounded-3xl bg-slate-900 border border-white/10 shadow-2xl relative">
      {/* Background neon visual line header */}
      <div id="glow-edge" className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-indigo-500/20 via-indigo-500/80 to-indigo-500/20" />

      {/* Header section */}
      <div id="profile-heading" className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <User className="w-5 h-5 text-indigo-400" /> Профиль Игрока
          </h2>
          <p className="text-xs text-slate-400 font-mono tracking-widest">ПЕРСОНАЛИЗАЦИЯ И ДОСТИЖЕНИЯ</p>
        </div>
        {onClose && (
          <button
            id="btn-close-profile-modal"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer transition"
          >
            ← Закрыть
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* LEFT COLUMN: Basic edit info and Stats */}
        <div id="profile-left-col" className="space-y-6">
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center">
            
            {/* Visual avatar center container */}
            <div className="relative group w-24 h-24 flex items-center justify-center text-5xl bg-slate-900 border-2 border-white/10 hover:border-indigo-500 rounded-full shadow-inner mb-4 transition-all">
              {avatar}
              <div className="absolute inset-x-0 bottom-0 bg-slate-950/80 py-0.5 text-[9px] text-slate-400 font-mono text-center rounded-b-full">
                КЛИК ДЛЯ ИЗМЕНЕНИЯ
              </div>
            </div>

            {/* Avatar Pool Quick Change Grid */}
            <div className="grid grid-cols-5 gap-1.5 mb-6 p-2 bg-slate-950/80 rounded-xl border border-white/5 max-h-[100px] overflow-y-auto w-full">
              {AVATAR_POOL.map((av) => (
                <button
                  id={`btn-pool-avatar-${av}`}
                  key={av}
                  type="button"
                  onClick={() => {
                    setAvatar(av);
                    setSuccessMsg('Аватар выбран. Нажмите кнопку "Сохранить", чтобы применить изменения.');
                  }}
                  className={`w-7 h-7 flex items-center justify-center text-sm rounded-lg transition ${
                    avatar === av ? 'bg-indigo-500/20 border border-indigo-500 text-white' : 'hover:bg-slate-800 text-slate-400'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>

            {/* Nickname modification */}
            <div className="w-full space-y-2 mb-4">
              {editingName ? (
                <div className="flex gap-2">
                  <input
                    id="edit-profile-input-name"
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={20}
                    className="flex-1 bg-slate-950 border border-indigo-500/40 text-slate-200 px-3 py-1.5 rounded-lg text-sm focus:outline-none"
                  />
                  <button
                    id="btn-edit-save"
                    onClick={handleSaveBasicProfile}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold font-sans cursor-pointer hover:bg-indigo-500 transition"
                  >
                    ОК
                  </button>
                </div>
              ) : (
                <div className="flex justify-between items-center bg-slate-950/80 border border-white/5 px-3 py-2 rounded-xl">
                  <span className="text-sm font-sans font-semibold text-slate-200">{nickname}</span>
                  <button
                    id="btn-toggle-edit-name"
                    onClick={() => setEditingName(true)}
                    className="p-1.5 rounded bg-slate-900 text-slate-400 hover:text-indigo-400 transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Save indicator notifications */}
            {(errorMsg || successMsg) && (
              <div className="w-full text-center py-1 select-none">
                {errorMsg && <p className="text-[11px] text-red-400 font-sans">⚠️ {errorMsg}</p>}
                {successMsg && <p className="text-[11px] text-indigo-400 font-sans">✓ {successMsg}</p>}
              </div>
            )}

            <button
              id="btn-save-basic-profile"
              disabled={loading}
              onClick={handleSaveBasicProfile}
              className="mt-2 w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-500/20 transition cursor-pointer"
            >
              Cохранить Профиль
            </button>
          </div>

          {/* Quick Statistics details */}
          <div id="profile-stats-panel" className="p-6 rounded-2xl bg-white/5 border border-white/5 space-y-4">
            <h3 className="text-xs font-mono text-slate-400 tracking-wider uppercase flex items-center gap-2">
              <Shield className="w-4 h-4 text-indigo-400" /> Игровая Статистика
            </h3>
            
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 bg-slate-950/80 rounded-xl border border-white/5">
                <span className="block text-[10px] font-mono text-slate-500 uppercase">Сыграно</span>
                <span className="text-lg font-sans font-bold text-slate-300">{profile.stats?.gamesPlayed || 0}</span>
              </div>
              <div className="p-3 bg-slate-950/80 rounded-xl border border-white/5">
                <span className="block text-[10px] font-mono text-slate-500 uppercase">Побед</span>
                <span className="text-lg font-sans font-bold text-indigo-400">{profile.stats?.gamesWon || 0}</span>
              </div>
            </div>

            <div className="p-4 bg-slate-950/80 rounded-xl border border-white/5 flex justify-between items-center">
              <div>
                <span className="block text-[10px] font-mono text-slate-500 uppercase">Всего Заработано</span>
                <span className="text-indigo-400 font-mono font-bold">$ {cumulativeEarnings.toLocaleString()}</span>
              </div>
              <span className="text-2xl animate-pulse">💰</span>
            </div>
          </div>
        </div>


        {/* CENTER / RIGHT SECTIONS */}
        <div id="profile-right-content" className="md:col-span-2 space-y-6">
          
          {/* SKIN OF FIGURES STORE */}
          <div id="skins-shop-card" className="p-6 rounded-2xl bg-white/5 border border-white/10">
            <h3 className="text-sm font-sans font-bold text-slate-200 mb-1 flex items-center gap-2">
              🎭 Скины Игровых Фигурок (3D)
            </h3>
            <p className="text-xs text-slate-400 font-sans mb-4">
              Зарабатывай пожизненное золото в играх, чтобы разблокировать доступ к элитным 3D фигуркам на карте!
            </p>

            <div className="space-y-3">
              {TOKEN_SKINS.map((skin) => {
                const isEquipped = profile.selectedToken === skin.id;
                // Unlocked if lifetime earnings milestone complies, or already in list
                const isUnlocked = profile.unlockedTokens.includes(skin.id) || cumulativeEarnings >= skin.cost;

                return (
                  <div
                    id={`skin-row-${skin.id}`}
                    key={skin.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between transition-all ${
                      isEquipped
                        ? 'bg-indigo-500/10 border-indigo-500/50 shadow-md shadow-indigo-550/5'
                        : isUnlocked
                        ? 'bg-slate-950/80 border-white/10 hover:border-indigo-500/30'
                        : 'bg-slate-950/40 border-white/5 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-lg bg-slate-900 border border-white/10 flex items-center justify-center text-2xl" style={{ textShadow: `0 0 10px ${skin.color}20` }}>
                        {skin.emoji}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-sans font-semibold text-slate-200">{skin.name}</span>
                          {!isUnlocked && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-white/10 text-[9px] font-mono uppercase flex items-center gap-1">
                              <Lock className="w-2 h-2" /> Закрыт
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 font-mono">
                          {skin.cost === 0 
                            ? 'Стартовый скин (Бесплатно)' 
                             : `Разблокируется при карьере $ ${skin.cost.toLocaleString()}`
                          }
                        </p>
                      </div>
                    </div>

                    <div>
                      {isEquipped ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 text-xs font-semibold">
                          <Check className="w-3.5 h-3.5" /> ВЫБРАН
                        </span>
                      ) : isUnlocked ? (
                        <button
                          id={`btn-equip-${skin.id}`}
                          onClick={() => handleEquipToken(skin.id)}
                          className="px-4 py-1.5 rounded-lg bg-white/5 hover:bg-indigo-600 text-slate-300 font-semibold text-xs border border-white/10 hover:text-white hover:border-indigo-500 transition cursor-pointer"
                        >
                          ВЫБРАТЬ
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 font-medium font-sans flex items-center gap-1">
                          Нужно еще $ {(skin.cost - cumulativeEarnings).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ACHIEVEMENTS BLOCK */}
          <div id="profile-achievements-card" className="p-6 rounded-2xl bg-white/5 border border-white/10">
            <h3 className="text-sm font-sans font-bold text-slate-200 mb-4 flex items-center gap-2">
              <Award className="w-4.5 h-4.5 text-indigo-400" /> Награды и Медали
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ALL_ACHIEVEMENTS.map((ach) => {
                const isUnlocked = profile.achievements && profile.achievements.includes(ach.id);

                return (
                  <div
                    id={`achievement-tile-${ach.id}`}
                    key={ach.id}
                    className={`p-3.5 rounded-xl border flex gap-3 transition ${
                      isUnlocked
                        ? 'bg-gradient-to-br from-indigo-500/5 to-indigo-500/10 border-indigo-500/30'
                        : 'bg-slate-950/20 border-white/5 opacity-60'
                    }`}
                  >
                    <div className={`w-12 h-12 flex items-center justify-center text-2xl rounded-lg bg-slate-900 border ${isUnlocked ? 'border-indigo-500/30' : 'border-white/5'}`}>
                      {ach.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-bold leading-none ${isUnlocked ? 'text-indigo-400' : 'text-slate-400'}`}>
                          {ach.title}
                        </span>
                        {isUnlocked && <CheckCircle2 className="w-3 h-3 text-indigo-400 inline" />}
                      </div>
                      <p className="text-[10px] text-slate-400 font-sans mt-1 leading-normal">{ach.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>


        </div>
      </div>
    </div>
  );
}
