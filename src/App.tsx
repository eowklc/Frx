import { useEffect, useState } from 'react';
import { MainMenu, ScreenName } from './components/MainMenu';
import { PlaySetup } from './components/PlaySetup';
import { CharacterGallery } from './components/CharacterGallery';
import { ShopScreen } from './components/ShopScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { CreditsScreen, StatisticsScreen } from './components/StatsAndCredits';
import { MissionsScreen } from './components/MissionsScreen';
import { BattleArena } from './components/BattleArena';
import { loadSaveData, persistSaveData, STARTER_CHARACTER_IDS } from './game/storage';
import { soundEngine } from './game/audio';
import { ACHIEVEMENTS } from './game/shopData';
import {
  applyMatchToMissions,
  countClaimableMissions,
  DAILY_MISSIONS,
  syncMissionPeriods,
  WEEKLY_MISSIONS,
} from './game/missions';
import { GameSettings, MatchConfig, MatchResult, MissionFrequency, SaveData } from './game/types';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenName>('menu');
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchConfig | null>(null);

  // Persist saveData whenever it changes
  useEffect(() => {
    persistSaveData(saveData);
  }, [saveData]);

  // Sync audio settings & screen music
  useEffect(() => {
    soundEngine.configure(
      saveData.settings.soundEnabled,
      saveData.settings.musicVolume,
      saveData.settings.sfxVolume
    );
  }, [saveData.settings]);

  useEffect(() => {
    if (screen === 'shop') {
      soundEngine.playMusic('shop');
    } else if (screen === 'battle') {
      soundEngine.playMusic('battle');
    } else {
      soundEngine.playMusic('menu');
    }
  }, [screen]);

  const handleToggleSound = () => {
    setSaveData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        soundEnabled: !prev.settings.soundEnabled,
      },
    }));
  };

  const handleBuyCharacter = (charId: string, price: number) => {
    setSaveData((prev) => {
      if (prev.coins < price || prev.unlockedCharacters.includes(charId)) return prev;
      const nextUnlocked = [...prev.unlockedCharacters, charId];
      const nextAch = [...prev.stats.unlockedAchievements];
      let bonusCoins = 0;

      const shopOwnedCount = nextUnlocked.filter((id) => !STARTER_CHARACTER_IDS.includes(id)).length;
      if (shopOwnedCount >= 3 && !nextAch.includes('ach_collector_3')) {
        const ach = ACHIEVEMENTS.find((a) => a.id === 'ach_collector_3');
        if (ach) {
          nextAch.push(ach.id);
          bonusCoins += ach.reward;
        }
      }

      return {
        ...prev,
        coins: prev.coins - price + bonusCoins,
        unlockedCharacters: nextUnlocked,
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + bonusCoins,
          unlockedAchievements: nextAch,
        },
      };
    });
  };

  const handleBuyAccessory = (accId: string, price: number) => {
    setSaveData((prev) => {
      if (prev.coins < price || prev.unlockedAccessories.includes(accId)) return prev;
      return {
        ...prev,
        coins: prev.coins - price,
        unlockedAccessories: [...prev.unlockedAccessories, accId],
      };
    });
  };

  const handleToggleEquipAccessory = (player: 0 | 1, accId: string) => {
    setSaveData((prev) => {
      const key = player === 0 ? 'equippedP1Accessories' : 'equippedP2Accessories';
      const current = prev[key];
      let next: string[];
      if (current.includes(accId)) {
        next = current.filter((id) => id !== accId);
      } else if (current.length >= 2) {
        next = [current[1], accId];
      } else {
        next = [...current, accId];
      }
      return { ...prev, [key]: next };
    });
  };

  const handleSettingsChange = (nextSettings: GameSettings) => {
    setSaveData((prev) => ({ ...prev, settings: nextSettings }));
  };

  const handleStartBattle = (config: MatchConfig) => {
    setActiveMatchConfig(config);
    setScreen('battle');
  };

  const handleMatchFinishSave = (result: MatchResult) => {
    setSaveData((prev) => {
      const nextAch = Array.from(
        new Set([...prev.stats.unlockedAchievements, ...result.unlockedAchievements])
      );
      const countBotProgress = result.mode === 'vs_bot' && result.botDifficulty !== 'easy';
      return {
        ...prev,
        coins: prev.coins + result.coinsEarned,
        stats: {
          matchesPlayed: prev.stats.matchesPlayed + 1,
          matchesWon: prev.stats.matchesWon + (countBotProgress && result.winner === 'p1' ? 1 : 0),
          totalKills: prev.stats.totalKills + (countBotProgress ? result.p1Stats.kills : 0),
          highestCombo: countBotProgress
            ? Math.max(prev.stats.highestCombo, result.p1Stats.maxCombo)
            : prev.stats.highestCombo,
          totalDamageDealt: prev.stats.totalDamageDealt + result.p1Stats.damageDealt,
          totalCrits: prev.stats.totalCrits + (countBotProgress ? result.p1Stats.critsLanded : 0),
          totalCoinsEarned: prev.stats.totalCoinsEarned + result.coinsEarned,
          unlockedAchievements: nextAch,
        },
        missions: applyMatchToMissions(prev.missions, result),
      };
    });
  };

  const handleClaimMission = (missionId: string, frequency: MissionFrequency) => {
    setSaveData((prev) => {
      const synced = syncMissionPeriods(prev.missions);
      const list = frequency === 'daily' ? DAILY_MISSIONS : WEEKLY_MISSIONS;
      const def = list.find((m) => m.id === missionId);
      if (!def) return prev;

      const progressMap = frequency === 'daily' ? synced.dailyProgress : synced.weeklyProgress;
      const claimedList = frequency === 'daily' ? synced.dailyClaimed : synced.weeklyClaimed;

      if ((progressMap[missionId] || 0) < def.target || claimedList.includes(missionId)) {
        return prev;
      }

      const nextMissions = {
        ...synced,
        dailyClaimed: frequency === 'daily' ? [...synced.dailyClaimed, missionId] : synced.dailyClaimed,
        weeklyClaimed: frequency === 'weekly' ? [...synced.weeklyClaimed, missionId] : synced.weeklyClaimed,
      };

      return {
        ...prev,
        coins: prev.coins + def.reward,
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + def.reward,
        },
        missions: nextMissions,
      };
    });
  };

  const handleClaimAllMissions = (frequency: MissionFrequency) => {
    setSaveData((prev) => {
      const synced = syncMissionPeriods(prev.missions);
      const list = frequency === 'daily' ? DAILY_MISSIONS : WEEKLY_MISSIONS;
      const progressMap = frequency === 'daily' ? synced.dailyProgress : synced.weeklyProgress;
      const claimedList = frequency === 'daily' ? synced.dailyClaimed : synced.weeklyClaimed;

      const newlyClaimed: string[] = [];
      let totalReward = 0;

      for (const m of list) {
        if ((progressMap[m.id] || 0) >= m.target && !claimedList.includes(m.id)) {
          newlyClaimed.push(m.id);
          totalReward += m.reward;
        }
      }

      if (newlyClaimed.length === 0) return prev;

      const nextMissions = {
        ...synced,
        dailyClaimed: frequency === 'daily' ? [...synced.dailyClaimed, ...newlyClaimed] : synced.dailyClaimed,
        weeklyClaimed: frequency === 'weekly' ? [...synced.weeklyClaimed, ...newlyClaimed] : synced.weeklyClaimed,
      };

      return {
        ...prev,
        coins: prev.coins + totalReward,
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + totalReward,
        },
        missions: nextMissions,
      };
    });
  };

  if (screen === 'battle' && activeMatchConfig) {
    return (
      <BattleArena
        config={activeMatchConfig}
        settings={saveData.settings}
        saveData={saveData}
        onFinishSave={handleMatchFinishSave}
        onSpendCoin={(amount) =>
          setSaveData((prev) => ({ ...prev, coins: Math.max(0, prev.coins - amount) }))
        }
        onExitMenu={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'play_setup') {
    return (
      <PlaySetup
        unlockedCharacters={saveData.unlockedCharacters}
        unlockedAccessories={saveData.unlockedAccessories}
        equippedP1={saveData.equippedP1Accessories}
        equippedP2={saveData.equippedP2Accessories}
        settings={saveData.settings}
        onStartBattle={handleStartBattle}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'characters') {
    return (
      <CharacterGallery
        unlockedCharacters={saveData.unlockedCharacters}
        onBack={() => setScreen('menu')}
        onGoToShop={() => setScreen('shop')}
      />
    );
  }

  if (screen === 'shop') {
    return (
      <ShopScreen
        coins={saveData.coins}
        unlockedCharacters={saveData.unlockedCharacters}
        unlockedAccessories={saveData.unlockedAccessories}
        equippedP1={saveData.equippedP1Accessories}
        equippedP2={saveData.equippedP2Accessories}
        onBuyCharacter={handleBuyCharacter}
        onBuyAccessory={handleBuyAccessory}
        onToggleEquipAccessory={handleToggleEquipAccessory}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        settings={saveData.settings}
        onChange={handleSettingsChange}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'statistics') {
    return (
      <StatisticsScreen stats={saveData.stats} onBack={() => setScreen('menu')} />
    );
  }

  if (screen === 'missions') {
    return (
      <MissionsScreen
        coins={saveData.coins}
        missions={saveData.missions}
        onClaimMission={handleClaimMission}
        onClaimAll={handleClaimAllMissions}
        onBack={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'credits') {
    return <CreditsScreen onBack={() => setScreen('menu')} />;
  }

  return (
    <MainMenu
      coins={saveData.coins}
      claimableMissionsCount={countClaimableMissions(saveData.missions)}
      soundEnabled={saveData.settings.soundEnabled}
      onToggleSound={handleToggleSound}
      onNavigate={setScreen}
    />
  );
}
