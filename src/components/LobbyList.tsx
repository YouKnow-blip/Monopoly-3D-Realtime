import { useState, useEffect } from 'react';
import { collection, query, where, limit, onSnapshot, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameRoom, UserProfile, PlayerState } from '../types';
import { Play, Plus, Users, Loader2, ArrowRight } from 'lucide-react';

interface LobbyListProps {
  userProfile: UserProfile;
  onSelectGame: (gameId: string) => void;
}

export default function LobbyList({ userProfile, onSelectGame }: LobbyListProps) {
  const [games, setGames] = useState<GameRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    // Real-time listener for open games
    const gamesQuery = query(
      collection(db, 'games'),
      where('status', '==', 'waiting'),
      limit(10)
    );

    const unsubscribe = onSnapshot(
      gamesQuery,
      (snapshot) => {
        const roomsList: GameRoom[] = [];
        snapshot.forEach((doc) => {
          roomsList.push(doc.data() as GameRoom);
        });
        setGames(roomsList);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'games');
      }
    );

    return () => unsubscribe();
  }, []);

  const handleCreateGame = async () => {
    setCreating(true);
    setErrorMessage('');

    try {
      // 1. Generate unique Firebase ID
      const newGameRef = doc(collection(db, 'games'));
      const newGameId = newGameRef.id;

      const hostPlayer: PlayerState = {
        uid: userProfile.uid,
        nickname: userProfile.nickname,
        avatarUrl: userProfile.avatarUrl,
        token: userProfile.selectedToken,
        money: 1500, // Standard starting balance
        position: 0,
        inJail: false,
        jailTurns: 0,
        bankrupt: false,
        isConnected: true
      };

      const newGame: any = {
        gameId: newGameId,
        hostId: userProfile.uid,
        status: 'waiting',
        players: [hostPlayer],
        boardState: {}, // No owned properties initially
        currentTurnIndex: 0,
        dice: [1, 1],
        lastActionText: `Игра Создана хостом ${userProfile.nickname}. Ожидание игроков...`,
        winnerId: null,
        joinedPlayersCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      try {
        await setDoc(newGameRef, newGame);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `games/${newGameId}`);
      }

      onSelectGame(newGameId);
    } catch (err: any) {
      console.error('Error creating game:', err);
      setErrorMessage(err.message || 'Не удалось создать игру.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinGame = async (game: GameRoom) => {
    // Check if player is already inside the game
    const isAlreadyIn = game.players.some((p) => p.uid === userProfile.uid);
    if (isAlreadyIn) {
      onSelectGame(game.gameId);
      return;
    }

    // Check if room is full (max 6 players)
    if (game.players.length >= 6) {
      setErrorMessage('Извините, лобби уже переполнено (макс. 6 игроков).');
      return;
    }

    try {
      const gameRef = doc(db, 'games', game.gameId);

      const newJoiner: PlayerState = {
        uid: userProfile.uid,
        nickname: userProfile.nickname,
        avatarUrl: userProfile.avatarUrl,
        token: userProfile.selectedToken,
        money: 1500,
        position: 0,
        inJail: false,
        jailTurns: 0,
        bankrupt: false,
        isConnected: true
      };

      const updatedPlayers = [...game.players, newJoiner];

      const updatedPayload = {
        players: updatedPlayers,
        joinedPlayersCount: updatedPlayers.length,
        lastActionText: `Игрок ${userProfile.nickname} подключился к лобби!`,
        updatedAt: serverTimestamp()
      };

      try {
        await updateDoc(gameRef, updatedPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `games/${game.gameId}`);
      }

      onSelectGame(game.gameId);
    } catch (err: any) {
      console.error('Error joining game:', err);
      setErrorMessage(err.message || 'Не удалось подключиться к игре.');
    }
  };

  return (
    <div id="lobby-list" className="max-w-4xl mx-auto p-4 md:p-8 rounded-3xl bg-slate-900 border border-white/10 shadow-2xl relative">
      {/* Dynamic top bar decoration */}
      <div id="glow-header" className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-indigo-500/20 via-indigo-500/80 to-indigo-500/20" />

      {/* Main heading */}
      <div id="lobby-header" className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-8">
        <div>
          <h2 className="text-xl font-bold font-sans text-slate-100 flex items-center gap-2">
            🎲 Игровые Комнаты (Лобби)
          </h2>
          <p className="text-xs text-slate-400 font-mono uppercase tracking-widest text-[10px]">Подключайся к существующему или создай свой стол</p>
        </div>
        
        <button
          id="btn-host-new-game"
          onClick={handleCreateGame}
          disabled={creating}
          className="flex items-center justify-center gap-2 px-5 py-3 cursor-pointer rounded-xl bg-indigo-600 text-white font-bold text-xs tracking-wide transition shadow-lg shadow-indigo-500/20 hover:bg-indigo-550"
        >
          {creating ? (
            <Loader2 className="w-4 h-4 animate-spin text-white" />
          ) : (
            <Plus className="w-4 h-4 text-white" />
          )}
          СОЗДАТЬ СТОЛ
        </button>
      </div>

      {/* Error report */}
      {errorMessage && (
        <div id="lobby-error-bar" className="p-3 mb-6 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-sans text-center">
          ⚠️ {errorMessage}
        </div>
      )}

      {/* Lobby Listing */}
      {loading ? (
        <div id="lobby-loading-indicator" className="py-20 flex flex-col items-center justify-center text-slate-500 font-mono text-xs">
          <Loader2 className="w-10 h-10 animate-spin text-indigo-400 mb-4" />
          ПОИСК АКТИВНЫХ ИГР...
        </div>
      ) : games.length === 0 ? (
        <div id="lobby-empty-placeholder" className="py-16 text-center border-2 border-dashed border-white/5 bg-slate-950/20 rounded-2xl flex flex-col items-center">
          <span className="text-4xl mb-4">🎰</span>
          <h3 className="text-sm font-sans font-semibold text-slate-300">Активных столов не найдено</h3>
          <p className="text-xs text-slate-500 max-w-sm font-sans mt-1">
            Создайте первый игровой стол, нажав кнопку «Создать Стол» в верхнем углу, и пригласите друзей!
          </p>
        </div>
      ) : (
        <div id="lobby-games-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {games.map((room) => {
            const isHost = room.hostId === userProfile.uid;
            
            return (
              <div
                id={`lobby-room-card-${room.gameId}`}
                key={room.gameId}
                className="p-5 rounded-2xl bg-white/5 border border-white/5 hover:border-indigo-550/30 transition flex flex-col justify-between shadow-sm relative overflow-hidden"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-[10px] font-mono text-indigo-400 font-bold tracking-wider uppercase bg-indigo-500/5 border border-indigo-500/20 px-2 py-0.5 rounded">
                      ID: {room.gameId.substring(0, 8).toUpperCase()}
                    </span>
                    <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" /> {room.players.length} / 6 игроков
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold font-sans text-slate-200 mb-1">
                    Стол от {room.players[0]?.nickname || 'Анонима'}
                  </h3>
                  
                  {/* Active playing roster snippet */}
                  <div className="flex gap-1.5 flex-wrap my-3">
                    {room.players.map((p) => (
                      <span key={p.uid} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-white/5 text-slate-300">
                        <span>{p.avatarUrl}</span> <span className="max-w-[80px] truncate font-sans">{p.nickname}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10 flex justify-between items-center">
                  <span className="text-[10px] font-mono text-slate-500">
                    Статус: Ожидание игроков
                  </span>
                  
                  <button
                    id={`btn-join-room-${room.gameId}`}
                    onClick={() => handleJoinGame(room)}
                    className="flex items-center gap-1.5 px-4 py-2 cursor-pointer bg-white/5 border border-white/5 hover:border-indigo-500 hover:bg-indigo-650 rounded-xl text-xs font-bold text-slate-300 hover:text-white transition"
                  >
                    {isHost ? 'ВЕРНУТЬСЯ' : 'ИГРАТЬ'} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

}
