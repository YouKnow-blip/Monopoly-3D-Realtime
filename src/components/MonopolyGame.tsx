import { useState, useEffect, useRef } from 'react';
import { doc, onSnapshot, updateDoc, serverTimestamp, setDoc, getDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameRoom, PlayerState, PropertyOwnership, MONOPOLY_TILES, ALL_ACHIEVEMENTS, TOKEN_SKINS, BoardTile, UserProfile } from '../types';
import ThreeBoard, { getTileCoords } from './ThreeBoard';
import { Sparkles, Dice5, UserMinus, UserCheck, Scroll, Building, Landmark, DollarSign, Check } from 'lucide-react';

interface MonopolyGameProps {
  gameId: string;
  userProfile: UserProfile;
  onExitGame: () => void;
  onUpdateProfileStats: (winsCount: number, careerEarnings: number, newAchievements: string[]) => void;
}

const CARDS_POOL = [
  { text: "Наследство от дядюшки! Получите $150.", amount: 150 },
  { text: "Штраф за нарушение правил парковки: заплатите $50.", amount: -50 },
  { text: "Возврат излишков по налогам! Получите $100.", amount: 100 },
  { text: "Медицинские расходы: оплатите счет на $100.", amount: -100 },
  { text: "Вы выиграли в лотерею! Получите $200.", amount: 200 },
  { text: "Расходы на ремонт авто: заплатите $150.", amount: -150 },
  { text: "Свидание в ресторане: потрачено $80.", amount: -80 },
  { text: "Кэшбэк по банковской карте! Зачислено $50.", amount: 50 }
];

export default function MonopolyGame({ gameId, userProfile, onExitGame, onUpdateProfileStats }: MonopolyGameProps) {
  const [game, setGame] = useState<GameRoom | null>(null);
  const [activeTileIndex, setActiveTileIndex] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Custom states for dice rolls to play quick visual dice roll animation
  const [isRolling, setIsRolling] = useState(false);
  const [visualDice, setVisualDice] = useState<number[]>([1, 1]);

  useEffect(() => {
    // Subscribe to Firestore Game Session changes
    const gameRef = doc(db, 'games', gameId);
    
    const unsubscribe = onSnapshot(gameRef, (snapshot) => {
      if (snapshot.exists()) {
        const gameData = snapshot.data() as GameRoom;
        setGame(gameData);
      } else {
        setErrorMsg('Эта игра больше не существует.');
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `games/${gameId}`);
    });

    return () => unsubscribe();
  }, [gameId]);

  if (loading) {
    return (
      <div id="game-scren-loading" className="py-24 text-center text-slate-500 font-mono text-xs flex flex-col items-center justify-center">
        <Dice5 className="w-12 h-12 animate-spin text-emerald-400 mb-4" />
        ЗАГРУЗКА ИГРОВОГО СТОЛА...
      </div>
    );
  }

  if (errorMsg || !game) {
    return (
      <div id="game-screen-error" className="max-w-md mx-auto py-16 text-center text-slate-400 font-sans">
        <p className="mb-4 text-red-400 font-semibold">{errorMsg || 'Игра не найдена'}</p>
        <button
          id="btn-error-exit"
          onClick={onExitGame}
          className="px-6 py-2 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
        >
          Вернуться в лобби
        </button>
      </div>
    );
  }

  const userPlayerIndex = game.players.findIndex((p) => p.uid === userProfile.uid);
  const isUserInGame = userPlayerIndex !== -1;
  const isMyTurn = isUserInGame && game.currentTurnIndex === userPlayerIndex;
  const currPlayer = game.players[game.currentTurnIndex];

  // Tile helper
  const selectedTile = MONOPOLY_TILES[activeTileIndex];
  const tileOwnership = game.boardState[activeTileIndex] || { ownerUid: null, houses: 0 };
  const tileOwnerPlayer = tileOwnership.ownerUid 
    ? game.players.find(p => p.uid === tileOwnership.ownerUid)
    : null;

  // Start active game session (Host only)
  const handleStartGame = async () => {
    if (game.hostId !== userProfile.uid) return;
    if (game.players.length < 2) {
      setErrorMsg('Для начала игры нужно как минимум 2 игрока!');
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }

    try {
      const gameRef = doc(db, 'games', gameId);
      const updatedPayload = {
        status: 'playing',
        lastActionText: 'Игра началась! Первый ход делает хост стола.',
        updatedAt: serverTimestamp()
      };
      await updateDoc(gameRef, updatedPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
    }
  };

  // Rol dices logic
  const handleRollDiceAndMove = async () => {
    if (!isMyTurn || game.status !== 'playing' || isRolling) return;
    setIsRolling(true);

    let tick = 0;
    const interval = setInterval(() => {
      setVisualDice([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
      tick++;
      if (tick > 12) {
        clearInterval(interval);
        executeActualMove();
      }
    }, 70);

    const executeActualMove = async () => {
      const die1 = Math.floor(Math.random() * 6) + 1;
      const die2 = Math.floor(Math.random() * 6) + 1;
      const rollSum = die1 + die2;
      setVisualDice([die1, die2]);

      const gameRef = doc(db, 'games', gameId);
      const myState = game.players[userPlayerIndex];
      
      let newPosition = myState.position;
      let newInJail = myState.inJail;
      let newJailTurns = myState.jailTurns;
      let newMoney = myState.money;
      let rollActionLog = '';

      if (myState.inJail) {
        if (die1 === die2) {
          newInJail = false;
          newJailTurns = 0;
          rollActionLog = `Игрок ${myState.nickname} выбросил дубль (${die1}:${die2}) и освободился из тюрьмы!`;
        } else {
          newJailTurns += 1;
          if (newJailTurns >= 3) {
            newInJail = false;
            newJailTurns = 0;
            newMoney -= 50; // Auto fine
            rollActionLog = `Игрок ${myState.nickname} отсидел 3 хода, заплатил штраф $50 и освободился!`;
          } else {
            rollActionLog = `Игрок ${myState.nickname} выбросил (${die1}:${die2}) и остается в тюрьме. Попытка ${newJailTurns}/3.`;
          }
        }
      }

      // Move player figure if free
      if (!newInJail) {
        const oldPosition = myState.position;
        newPosition = (oldPosition + rollSum) % 40;
        
        // Pass GO bonus
        if (newPosition < oldPosition) {
          newMoney += 200;
          rollActionLog = `Игрок ${myState.nickname} выбросил ${rollSum} (${die1}:${die2}) и прошел поле СТАРТ! Получено $200.`;
        } else {
          rollActionLog = `Игрок ${myState.nickname} выбросил ${rollSum} (${die1}:${die2}) и перешел на поле «${MONOPOLY_TILES[newPosition].name}».`;
        }
      }

      // Land on square rules evaluation
      const tileLanded = MONOPOLY_TILES[newPosition];
      let balanceActionText = '';

      if (!newInJail) {
        if (tileLanded.category === 'tax') {
          // Pay Taxes
          const taxFine = tileLanded.rent[0];
          newMoney -= taxFine;
          balanceActionText = ` Налог удержан в размере -$${taxFine}.`;
        } else if (tileLanded.category === 'gotojail') {
          // Send to Jail
          newPosition = 10;
          newInJail = true;
          newJailTurns = 0;
          balanceActionText = ` Отправляйтесь в тюрьму за нарушение экономических законов!`;
        } else if (tileLanded.category === 'chance' || tileLanded.category === 'chest') {
          // Draw random card
          const drawnCard = CARDS_POOL[Math.floor(Math.random() * CARDS_POOL.length)];
          newMoney += drawnCard.amount;
          balanceActionText = ` [Шанс]: ${drawnCard.text}`;
        } else if (['property', 'railroad', 'utility'].includes(tileLanded.category)) {
          // Property rentals settlement
          const ownership = game.boardState[newPosition];
          if (ownership && ownership.ownerUid && ownership.ownerUid !== myState.uid) {
            // Pay Rent to Owner if they are not bankrupt
            const propOwner = game.players.find(p => p.uid === ownership.ownerUid);
            if (propOwner && !propOwner.bankrupt) {
              let rentToPay = tileLanded.rent[0]; // base rent
              
              if (tileLanded.category === 'property' && ownership.houses > 0) {
                rentToPay = tileLanded.rent[ownership.houses];
              } else if (tileLanded.category === 'railroad') {
                // Count owned railroads of owner
                const railroadsCount = MONOPOLY_TILES.filter((tile, idx) => {
                  return tile.category === 'railroad' && game.boardState[idx]?.ownerUid === propOwner.uid;
                }).length;
                rentToPay = tileLanded.rent[Math.max(0, Math.min(railroadsCount - 1, 3))];
              }

              newMoney -= rentToPay;
              balanceActionText = ` Оплачена аренда в пользу ${propOwner.nickname} в размере -$${rentToPay}.`;

              // Settle add on owner side inside firebase transaction draft
              game.players.forEach(p => {
                if (p.uid === propOwner.uid) p.money += rentToPay;
              });
            }
          }
        }
      }

      // Map back mutated user state
      const nextPlayers = game.players.map((p, idx) => {
        if (idx === userPlayerIndex) {
          return {
            ...p,
            position: newPosition,
            inJail: newInJail,
            jailTurns: newJailTurns,
            money: newMoney
          };
        }
        return p;
      });

      // Update Firestore board index pointer
      setActiveTileIndex(newPosition);

      try {
        await updateDoc(gameRef, {
          players: nextPlayers,
          dice: [die1, die2],
          lastActionText: `${rollActionLog}${balanceActionText}`,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
      }
      setIsRolling(false);
    };
  };

  // Buy properties
  const handleBuyProperty = async () => {
    if (!isMyTurn || game.status !== 'playing') return;

    const myState = game.players[userPlayerIndex];
    const tileCoords = myState.position;
    const propTile = MONOPOLY_TILES[tileCoords];

    const currentOwnership = game.boardState[tileCoords] || { ownerUid: null, houses: 0 };
    if (currentOwnership.ownerUid) return; // already owned

    if (myState.money < propTile.price) {
      setErrorMsg('Недостаточно средств для покупки этой недвижимости!');
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }

    try {
      const gameRef = doc(db, 'games', gameId);
      
      const nextPlayers = game.players.map((p, idx) => {
        if (idx === userPlayerIndex) {
          return { ...p, money: p.money - propTile.price };
        }
        return p;
      });

      const nextBoardState = {
        ...game.boardState,
        [tileCoords]: { ownerUid: myState.uid, houses: 0 }
      };

      try {
        await updateDoc(gameRef, {
          players: nextPlayers,
          boardState: nextBoardState,
          lastActionText: `Игрок ${myState.nickname} приобрел недвижимость «${propTile.name}» за $${propTile.price}!`,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
      }

      // Check for monopolist achievement trigger
      const groupTilesCount = MONOPOLY_TILES.filter(t => t.group === propTile.group && t.category === 'property').length;
      const ownedByMeInGroupCount = MONOPOLY_TILES.filter((t, idx) => {
        return t.group === propTile.group && nextBoardState[idx]?.ownerUid === myState.uid;
      }).length;

      if (ownedByMeInGroupCount === groupTilesCount && propTile.group !== 'special') {
        const currentAwards = [...userProfile.achievements];
        if (!currentAwards.includes('monopolist')) {
          currentAwards.push('monopolist');
          onUpdateProfileStats(userProfile.stats.gamesWon, userProfile.stats.totalEarnings + 100, currentAwards);
        }
      }

    } catch (err) {
      console.error(err);
    }
  };

  // Build House
  const handleUpgradeProperty = async (tileIdx: number) => {
    if (!isMyTurn || game.status !== 'playing') return;

    const myState = game.players[userPlayerIndex];
    const propTile = MONOPOLY_TILES[tileIdx];
    const currentOwnership = game.boardState[tileIdx] || { ownerUid: null, houses: 0 };

    if (currentOwnership.ownerUid !== myState.uid) return;
    if (currentOwnership.houses >= 5) return; // already Hotel (5 stars)

    if (myState.money < propTile.housePrice) {
      setErrorMsg('Ошибка: Недостаточно средств для постройки!');
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }

    // Verify Monopoly holding (must own all sites of this color group to upgrade)
    const colorGroup = propTile.group;
    const sameGroupTiles = MONOPOLY_TILES.filter(t => t.group === colorGroup && t.category === 'property');
    const doesOwnMonopoly = sameGroupTiles.every(t => game.boardState[t.index]?.ownerUid === myState.uid);

    if (!doesOwnMonopoly) {
      setErrorMsg('Вы должны собрать полную монополию цвета прежде чем строить дома!');
      setTimeout(() => setErrorMsg(''), 4000);
      return;
    }

    try {
      const gameRef = doc(db, 'games', gameId);
      
      const nextPlayers = game.players.map((p, idx) => {
        if (idx === userPlayerIndex) {
          return { ...p, money: p.money - propTile.housePrice };
        }
        return p;
      });

      const nextHouses = currentOwnership.houses + 1;
      const nextBoardState = {
        ...game.boardState,
        [tileIdx]: { ownerUid: myState.uid, houses: nextHouses }
      };

      const upgradeType = nextHouses === 5 ? 'Отель' : `Дом №${nextHouses}`;

      try {
        await updateDoc(gameRef, {
          players: nextPlayers,
          boardState: nextBoardState,
          lastActionText: `Игрок ${myState.nickname} построил ${upgradeType} на территории «${propTile.name}» за $${propTile.housePrice}!`,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
      }

      // Check achievements for hotel builder
      if (nextHouses === 5) {
        const awards = [...userProfile.achievements];
        if (!awards.includes('hotel_magnate')) {
          awards.push('hotel_magnate');
          onUpdateProfileStats(userProfile.stats.gamesWon, userProfile.stats.totalEarnings + 150, awards);
        }
      }

    } catch (err) {
      console.error(err);
    }
  };

  // End turn
  const handleEndTurn = async () => {
    if (!isMyTurn || game.status !== 'playing') return;

    try {
      const gameRef = doc(db, 'games', gameId);
      
      // Select next player that is not bankrupt
      let nextTurn = (game.currentTurnIndex + 1) % game.players.length;
      let limitCount = 0;
      while (game.players[nextTurn].bankrupt && limitCount < 10) {
        nextTurn = (nextTurn + 1) % game.players.length;
        limitCount++;
      }

      const activeNextPlayer = game.players[nextTurn];

      try {
        await updateDoc(gameRef, {
          currentTurnIndex: nextTurn,
          lastActionText: `Ход перешел ко игроку ${activeNextPlayer.nickname}. Выкатывайте кубики!`,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
      }

    } catch (err) {
      console.error(err);
    }
  };

  // Declare Bankruptcy
  const handleDeclareBankruptcy = async () => {
    if (!isMyTurn || game.status !== 'playing') return;

    try {
      const gameRef = doc(db, 'games', gameId);
      const myState = game.players[userPlayerIndex];

      // Clean up my properties (remove ownership)
      const cleanedBoardState = { ...game.boardState };
      Object.entries(cleanedBoardState).forEach(([tileIdx, val]) => {
        const ownership = val as PropertyOwnership;
        if (ownership.ownerUid === myState.uid) {
          cleanedBoardState[tileIdx] = { ownerUid: null, houses: 0 };
        }
      });

      // Mark user as bankrupt
      const updatedPlayers = game.players.map((p, idx) => {
        if (idx === userPlayerIndex) {
          return { ...p, bankrupt: true, money: 0 };
        }
        return p;
      });

      // Check if only 1 active player remains (WINNER!)
      const unresolvedActivePlayers = updatedPlayers.filter(p => !p.bankrupt);
      let endPayload: any = {
        players: updatedPlayers,
        boardState: cleanedBoardState,
        lastActionText: `Игрок ${myState.nickname} объявил о Банкротстве и покинул рынок...`,
        updatedAt: serverTimestamp()
      };

      if (unresolvedActivePlayers.length === 1) {
        const winner = unresolvedActivePlayers[0];
        endPayload.status = 'completed';
        endPayload.winnerId = winner.uid;
        endPayload.lastActionText = `🏆 ИГРА ОКОНЧЕНА! Игрок ${winner.nickname} одержал финансовую победу!`;

        // Update winner profiles stats dynamically (only triggered when host detects it or if the winner does it)
        // Let's grant career rewards to profile!
        if (winner.uid === userProfile.uid) {
          const currentWins = userProfile.stats.gamesWon + 1;
          const currentEarning = userProfile.stats.totalEarnings + 500;
          const currentAwardsList = [...userProfile.achievements];
          if (!currentAwardsList.includes('first_win')) {
            currentAwardsList.push('first_win');
          }
          onUpdateProfileStats(currentWins, currentEarning, currentAwardsList);
        }
      }

      // Automatically move next turn index if matching ours
      let nextTurn = (game.currentTurnIndex + 1) % updatedPlayers.length;
      while (updatedPlayers[nextTurn].bankrupt) {
        nextTurn = (nextTurn + 1) % updatedPlayers.length;
      }
      endPayload.currentTurnIndex = nextTurn;

      try {
        await updateDoc(gameRef, endPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `games/${gameId}`);
      }

    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div id="monopoly-active-game-viewport" className="w-full max-w-6xl mx-auto space-y-6">
      
      {/* HEADER ROW BAR */}
      <div id="active-game-header" className="flex flex-col sm:flex-row justify-between sm:items-center p-4 bg-slate-950/40 border border-slate-800 rounded-2xl gap-4">
        <div>
          <span className="text-[9px] font-mono text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded mr-2 uppercase">
            СТОЛ #{gameId.substring(0, 6).toUpperCase()}
          </span>
          <span className="text-sm font-semibold text-slate-200 font-sans">
            {game.status === 'waiting' ? 'Зал Ожидания Соперников' : 'Игра в разгаре!'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {game.status === 'completed' && (
            <span className="px-3 py-1 bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-semibold rounded-lg font-sans">
              🏆 ИГРА ЗАВЕРШЕНА
            </span>
          )}
          <button
            id="btn-active-leave"
            onClick={onExitGame}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 hover:text-red-400 transition text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Выйти в меню
          </button>
        </div>
      </div>

      {game.status === 'waiting' ? (
        /* LOBBY WAITING SCREEN */
        <div id="lobby-waiting-card" className="max-w-xl mx-auto p-8 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-4xl mx-auto shadow-inner">
            ⏳
          </div>
          <div>
            <h3 className="text-lg font-bold font-sans text-slate-100">Ожидание подключения соперников</h3>
            <p className="text-xs text-slate-400 font-sans mt-1">
              Минимум 2 игрока требуются для запуска. Пригласите друзей в комнату!
            </p>
          </div>

          <div className="bg-slate-950/40 border border-slate-850 p-4 rounded-2xl text-left">
            <h4 className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-2">ПОДКЛЮЧЕННЫЕ ИГРОКИ ({game.players.length}/6)</h4>
            <div className="divide-y divide-slate-900">
              {game.players.map((p, idx) => (
                <div key={p.uid} className="flex justify-between items-center py-2 text-xs font-sans">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{p.avatarUrl}</span>
                    <span className="text-slate-200 font-semibold">{p.nickname}</span>
                    {idx === 0 && <span className="text-[9px] bg-emerald-500/15 text-emerald-400 px-1.5 py-0.2 rounded border border-emerald-500/20">ХОСТ</span>}
                  </div>
                  <span className="text-emerald-400 font-mono flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Подключен
                  </span>
                </div>
              ))}
            </div>
          </div>

          {game.hostId === userProfile.uid ? (
            <button
              id="btn-host-force-start"
              onClick={handleStartGame}
              className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-sans font-bold text-sm tracking-wide rounded-2xl hover:shadow-lg hover:shadow-emerald-500/10 cursor-pointer transition capitalize"
            >
              НАЧАТЬ ИГРУ СЕЙЧАС ({game.players.length} игрок)
            </button>
          ) : (
            <div className="p-3.5 bg-slate-950/60 border border-slate-850 rounded-xl text-slate-400 text-xs font-sans">
              Ожидание, пока создатель лобби запустит настольное поле...
            </div>
          )}
        </div>
      ) : (
        /* MAIN GAMEPLAY VIEW */
        <div id="monopoly-grid-layout" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* THREE.JS 3D BOARD WINDOW (LEFT/CENTER) */}
          <div className="lg:col-span-2 space-y-4">
            <ThreeBoard
              players={game.players}
              boardState={game.boardState}
              currentTurnIndex={game.currentTurnIndex}
            />

            {/* DYNAMIC LANDING AND BUYING OPTIONS */}
            <div id="turn-actions-card" className="p-5 bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-3xl relative overflow-hidden flex flex-col md:flex-row justify-between items-center gap-6">
              
              {/* CURRENT DICE STATUS */}
              <div className="flex items-center gap-4">
                <div className="flex gap-2">
                  <div className={`w-12 h-12 rounded-xl border border-slate-700 flex items-center justify-center text-xl font-mono font-black shadow bg-slate-100 text-slate-950 ${isRolling ? 'animate-bounce rotation-all' : ''}`}>
                    {visualDice[0]}
                  </div>
                  <div className={`w-12 h-12 rounded-xl border border-slate-700 flex items-center justify-center text-xl font-mono font-black shadow bg-slate-100 text-slate-950 ${isRolling ? 'animate-bounce' : ''}`}>
                    {visualDice[1]}
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-mono text-slate-500 uppercase">АКТИВНЫЙ ИГРОК</h4>
                  <p className="text-sm font-sans font-semibold text-slate-200 flex items-center gap-1.5">
                    <span>{currPlayer.avatarUrl}</span>
                    <span>{currPlayer.nickname}</span>
                  </p>
                </div>
              </div>

              {/* GAME ROLLING ACTIONS */}
              <div className="flex flex-wrap gap-3 w-full md:w-auto justify-end">
                {isMyTurn && game.status === 'playing' ? (
                  <>
                    <button
                      id="btn-roll-cube"
                      onClick={handleRollDiceAndMove}
                      disabled={isRolling}
                      className="px-6 py-3.5 cursor-pointer rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:shadow-md hover:shadow-emerald-500/10 text-slate-950 font-bold text-xs tracking-wide transition flex items-center gap-1.5"
                    >
                      <Dice5 className="w-4 h-4" /> ВЫБРОСИТЬ КУБИКИ
                    </button>

                    {/* Conditional upgrade / buy trigger button */}
                    {(!tileOwnership.ownerUid && ['property', 'railroad', 'utility'].includes(selectedTile.category) && selectedTile.index === game.players[userPlayerIndex].position) && (
                      <button
                        id="btn-buy-prop"
                        onClick={handleBuyProperty}
                        className="px-6 py-3.5 cursor-pointer rounded-2xl bg-slate-800 border border-slate-700 hover:bg-slate-700 text-emerald-400 font-bold text-xs tracking-wide transition uppercase"
                      >
                        Купить «{selectedTile.name}» за ${selectedTile.price}
                      </button>
                    )}

                    {/* Direct build house upgrade on active tile if owned by current selector */}
                    {(tileOwnership.ownerUid === userProfile.uid && tileOwnership.houses < 5 && selectedTile.category === 'property' && selectedTile.index === game.players[userPlayerIndex].position) && (
                      <button
                        id="btn-upgrade-prop"
                        onClick={() => handleUpgradeProperty(selectedTile.index)}
                        className="px-6 py-3.5 cursor-pointer rounded-2xl bg-blue-600/20 border border-blue-500/40 hover:bg-blue-600/30 text-blue-400 font-bold text-xs tracking-wide transition uppercase"
                      >
                        Построить {tileOwnership.houses === 4 ? 'Отель' : 'Дом'} за ${selectedTile.housePrice}
                      </button>
                    )}

                    <button
                      id="btn-declare-bankrupt"
                      onClick={handleDeclareBankruptcy}
                      className="px-4 py-3.5 rounded-2xl cursor-pointer hover:bg-red-500/10 text-red-400 hover:text-red-300 transition text-xs font-bold"
                    >
                      БАНКРОТСТВО
                    </button>

                    <button
                      id="btn-end-turn"
                      onClick={handleEndTurn}
                      disabled={isRolling}
                      className="px-6 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-950 font-bold text-xs tracking-wide transition font-sans cursor-pointer"
                    >
                      ПЕРЕДАТЬ ХОД
                    </button>
                  </>
                ) : (
                  <div className="text-xs font-mono text-slate-500 bg-slate-950/40 border border-slate-850 px-4 py-3 rounded-2xl">
                    ⏱️ Ожидание хода игрока {currPlayer.nickname}...
                  </div>
                )}
              </div>
            </div>

            {/* ERROR GRAPH */}
            {errorMsg && (
              <div id="game-instant-error" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-sans text-center">
                ⚠️ {errorMsg}
              </div>
            )}
          </div>

          {/* RIGHT SIDEBOARD STATUS PANEL */}
          <div id="game-right-sideboard" className="space-y-6">
            
            {/* PLAYERS BALANCES COLUMN */}
            <div id="sidebar-players-status" className="p-5 bg-slate-900 border border-slate-850 rounded-3xl">
              <h3 className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-2 border-b border-slate-950">
                <Landmark className="w-4 h-4 text-emerald-400" /> Финансы Игроков
              </h3>

              <div className="space-y-2">
                {game.players.map((p, idx) => {
                  const skin = TOKEN_SKINS.find(s => s.id === p.token) || TOKEN_SKINS[0];
                  
                  return (
                    <div
                      id={`sidebar-player-${p.uid}`}
                      key={p.uid}
                      className={`p-2.5 rounded-xl border flex items-center justify-between ${
                        idx === game.currentTurnIndex
                          ? 'bg-slate-950 border-emerald-500/40 shadow-inner'
                          : 'bg-slate-950/40 border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-lg shadow-inner">
                          {p.avatarUrl}
                        </div>
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-sans font-bold text-slate-200 truncate max-w-[100px]">{p.nickname}</span>
                            {p.uid === userProfile.uid && <span className="text-[9px] text-slate-400 font-sans leading-none opacity-75">(Вы)</span>}
                          </div>
                          
                          {/* Mini active badge indications */}
                          <div className="flex gap-1 items-center mt-0.5">
                            <span className="text-[9px] font-mono transform scale-90 origin-left" style={{ color: skin.color }}>
                              {skin.emoji} {skin.name}
                            </span>
                            {p.inJail && <span className="text-[8px] bg-red-500/15 border border-red-500/20 text-red-400 px-1 rounded uppercase">Тюрьма</span>}
                            {p.bankrupt && <span className="text-[8px] bg-slate-800 border border-slate-700 text-slate-500 px-1 rounded uppercase">Банкрот</span>}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`text-xs font-mono font-bold block ${p.bankrupt ? 'line-through text-slate-600' : 'text-emerald-400'}`}>
                          $ {p.money.toLocaleString()}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500 uppercase">
                          Ячейка: {p.position}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* REALTIME SYSTEM ACT LOG */}
            <div id="system-rolling-logs" className="p-5 bg-slate-900 border border-slate-850 rounded-3xl">
              <h3 className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5 pb-2 border-b border-slate-950">
                <Scroll className="w-4 h-4 text-emerald-400" /> Лог Событий стола (Live)
              </h3>
              
              <div className="bg-slate-950/50 p-3 rounded-2xl border border-slate-950/60 min-h-[100px] max-h-[180px] overflow-y-auto">
                <p className="text-[11px] font-mono text-emerald-400/90 leading-relaxed">
                  📟 {game.lastActionText}
                </p>
                <p className="text-[9px] font-mono text-slate-600 mt-2">
                  Обновлено: {game.updatedAt?.seconds ? new Date(game.updatedAt.seconds * 1000).toLocaleTimeString() : 'Синхронно'}
                </p>
              </div>
            </div>

            {/* IN-GAME PROPERTY INSPECTOR */}
            <div id="sidebar-prop-inspector" className="p-5 bg-slate-900 border border-slate-855 rounded-3xl">
              <h3 className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-2 border-b border-slate-950">
                <Building className="w-4 h-4 text-emerald-400" /> Инспектор Участка
              </h3>

              <div className="flex gap-2 mb-3">
                <select
                  id="select-inspector-tile"
                  value={activeTileIndex}
                  onChange={(e) => setActiveTileIndex(parseInt(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 text-slate-300 text-xs px-3 py-2 rounded-xl focus:outline-none"
                >
                  {MONOPOLY_TILES.map((t) => (
                    <option key={t.index} value={t.index}>
                      [{t.index}] {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* PROPERTY SPEC BOX */}
              <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-850 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-xs font-sans font-bold text-slate-200">{selectedTile.name}</h4>
                    <span className="text-[10px] font-mono text-slate-500 uppercase">
                      Категория: {selectedTile.category}
                    </span>
                  </div>
                  {selectedTile.price > 0 && (
                    <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/20">
                      $ {selectedTile.price}
                    </span>
                  )}
                </div>

                {/* Ownership info block */}
                <div className="text-[11px] font-sans text-slate-400 border-t border-slate-900 pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span>Текущий владелец:</span>
                    <span className={tileOwnerPlayer ? 'text-slate-200 font-semibold' : 'text-slate-500 font-mono italic'}>
                      {tileOwnerPlayer ? tileOwnerPlayer.nickname : 'Банк'}
                    </span>
                  </div>
                  {selectedTile.category === 'property' && (
                    <div className="flex justify-between">
                      <span>Постройки (Дома):</span>
                      <span className="text-blue-400 font-semibold">
                        {tileOwnership.houses === 5 ? '🏩 Отель' : `${tileOwnership.houses} / 4 д.`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Rent Grid */}
                {selectedTile.price > 0 && (
                  <div className="border-t border-slate-900 pt-2">
                    <span className="block text-[9px] font-mono text-slate-500 uppercase mb-1">Сетка Аренды</span>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] font-mono text-slate-400">
                      <div className="flex justify-between">
                        <span>Базовая:</span>
                        <span className="text-slate-200">${selectedTile.rent[0]}</span>
                      </div>
                      {selectedTile.category === 'property' && (
                        <>
                          <div className="flex justify-between">
                            <span>1 Дом:</span>
                            <span className="text-slate-200">${selectedTile.rent[1]}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>2 Дома:</span>
                            <span className="text-slate-200">${selectedTile.rent[2]}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>3 Дома:</span>
                            <span className="text-slate-200">${selectedTile.rent[3]}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>4 Дома:</span>
                            <span className="text-slate-200">${selectedTile.rent[4]}</span>
                          </div>
                          <div className="flex justify-between col-span-2 text-emerald-400 font-semibold font-sans mt-0.5 pt-0.5 border-t border-slate-950">
                            <span>Отель (5 звезд):</span>
                            <span>${selectedTile.rent[5]}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
