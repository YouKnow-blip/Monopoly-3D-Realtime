import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, signInAnonymously } from 'firebase/auth';
import { doc, onSnapshot, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { UserProfile, TOKEN_SKINS } from './types';
import FastRegister from './components/FastRegister';
import ProfileEdit from './components/ProfileEdit';
import LobbyList from './components/LobbyList';
import MonopolyGame from './components/MonopolyGame';
import { Sparkles, Dice5, User, Flame, LogOut, Award, Trophy } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'lobby' | 'profile'>('lobby');
  const [authLoading, setAuthLoading] = useState(true);

  // 1. Listen to Firebase Authentication State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        
        // Listen to User Profile changes in Firestore
        const profileRef = doc(db, 'users', firebaseUser.uid);
        const unsubscribeProfile = onSnapshot(profileRef, (snapshot) => {
          if (snapshot.exists()) {
            setUserProfile(snapshot.data() as UserProfile);
          } else {
            setUserProfile(null);
          }
          setAuthLoading(false);
        }, (err) => {
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
          setAuthLoading(false);
        });

        return () => unsubscribeProfile();
      } else {
        setUser(null);
        setUserProfile(null);
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Handler to safely select & slide into active game
  const handleSelectGameAndPlay = async (gameId: string) => {
    // Increment stats.gamesPlayed for the user when joining/playing
    if (user && userProfile) {
      try {
        const userRef = doc(db, 'users', user.uid);
        const nextPlayed = (userProfile.stats?.gamesPlayed || 0) + 1;
        
        await updateDoc(userRef, {
          'stats.gamesPlayed': nextPlayed,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        console.error('Error incrementing gamesPlayed:', err);
      }
    }
    setCurrentGameId(gameId);
  };

  const handleUpdateProfileStats = async (wins: number, careerEarnings: number, newAchievements: string[]) => {
    if (!user || !userProfile) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        stats: {
          gamesPlayed: userProfile.stats?.gamesPlayed || 0,
          gamesWon: wins,
          totalEarnings: careerEarnings
        },
        achievements: newAchievements,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Error updating profile career rewards:', err);
    }
  };

  const handleRegisterComplete = (profile: UserProfile | null) => {
    if (profile) {
      setUserProfile(profile);
    }
  };

  const handleSignOut = async () => {
    if (window.confirm('Вы действительно хотите выйти из своего профиля? Записи будут сохранены.')) {
      try {
        await signOut(auth);
        setCurrentGameId(null);
        setActiveTab('lobby');
      } catch (err) {
        console.error('Signout failed:', err);
      }
    }
  };

  if (authLoading) {
    return (
      <div id="app-auth-init" className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-500 font-mono text-xs">
        <Dice5 className="w-12 h-12 animate-spin text-emerald-400 mb-4" />
        ИНИЦИАЛИЗАЦИЯ ДВИЖКА ИГРЫ...
      </div>
    );
  }

  // --- RENDERING IF USER NOT REGISTERED / SIGNED IN ---
  if (!user || !userProfile) {
    return (
      <main id="app-unauthenticated" className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div id="unauth-glow-top" className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-blue-500" />
        <FastRegister onRegisterComplete={handleRegisterComplete} />
      </main>
    );
  }

  // Find active figurine token specs matching current selection
  const mySkin = TOKEN_SKINS.find(s => s.id === userProfile.selectedToken) || TOKEN_SKINS[0];

  return (
    <main id="app-authenticated" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      
      {/* GLOBAL HIGH-CONTRAST HEADER */}
      <header id="global-nav-header" className="sticky top-0 z-50 bg-slate-900/85 backdrop-blur-md border-b border-white/10 shadow-md">
        <div className="max-w-6xl w-full mx-auto px-4 md:px-8 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          
          {/* Logo brand & tagline */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="text-2xl font-black italic text-white">M</span>
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight uppercase italic text-indigo-400">
                MONOPOLY <span className="text-white">ELITE</span>
              </h1>
              <p className="text-[9px] font-mono text-slate-400 uppercase tracking-widest leading-none mt-0.5">
                Real-Time Multiplayer
              </p>
            </div>
          </div>

          {/* Nav Tab toggles + Profile summary */}
          <div className="flex flex-wrap items-center gap-4 md:gap-6">
            {!currentGameId && (
              <div className="flex bg-slate-950 p-1 rounded-xl border border-white/5 gap-1 text-xs font-semibold">
                <button
                  id="tab-lobby-btn"
                  onClick={() => setActiveTab('lobby')}
                  className={`px-4 py-2 rounded-lg cursor-pointer transition ${
                    activeTab === 'lobby'
                      ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-500/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Карта Столов
                </button>
                <button
                  id="tab-profile-btn"
                  onClick={() => setActiveTab('profile')}
                  className={`px-4 py-2 rounded-lg cursor-pointer transition ${
                    activeTab === 'profile'
                      ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-500/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Мой Профиль
                </button>
              </div>
            )}

            {/* Micro Account card info summary and logout */}
            <div className="flex items-center bg-white/5 border border-white/5 pl-3 pr-2 py-1.5 rounded-xl gap-3">
              <div className="text-right">
                <span className="block text-xs font-sans font-bold text-slate-300">
                  {userProfile.nickname}
                </span>
                <span className="text-[9px] font-mono text-indigo-400 flex items-center gap-0.5 justify-end">
                  <Flame className="w-2.5 h-2.5" /> Скин: {mySkin.emoji} ({mySkin.name})
                </span>
              </div>
              <div className="w-9 h-9 bg-slate-900 border border-white/10 rounded-lg flex items-center justify-center text-xl shadow-inner">
                {userProfile.avatarUrl}
              </div>

              
              <button
                id="btn-nav-sign-out"
                onClick={handleSignOut}
                className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition cursor-pointer"
                title="Выйти"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>
      </header>

      {/* VIEWPORT AREA FRAME */}
      <section id="app-viewport" className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-8">
        {currentGameId ? (
          /* ACTIVE EXCLUSIVE MATCH WINDOW */
          <MonopolyGame
            gameId={currentGameId}
            userProfile={userProfile}
            onExitGame={() => setCurrentGameId(null)}
            onUpdateProfileStats={handleUpdateProfileStats}
          />
        ) : activeTab === 'lobby' ? (
          /* LOBBIES FINDER LISTING */
          <LobbyList
            userProfile={userProfile}
            onSelectGame={handleSelectGameAndPlay}
          />
        ) : (
          /* PROFILE CUSTOMIZATION SCREEN */
          <ProfileEdit
            profile={userProfile}
            onProfileUpdate={(updated) => setUserProfile(updated)}
            onClose={() => setActiveTab('lobby')}
          />
        )}
      </section>

      {/* FOOTER */}
      <footer id="global-nav-footer" className="mt-auto py-6 bg-slate-950/20 border-t border-slate-900/60 text-center text-[10px] font-mono text-slate-600">
        <p>© 2026 Monopoly 3D Realtime Studio. Сделано с любовью и Three.js.</p>
      </footer>
    </main>
  );
}
