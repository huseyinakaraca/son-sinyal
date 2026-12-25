import { RELAYS } from '../world/obstacles';
import { cargoCapacity, cargoSize, grantResource, type SupplyState } from './supplies';

export interface StoryStep {
  id: number;
  title: string;
  targetId?: string;
  done: boolean;
}

export interface SideQuest {
  id: 'salvager' | 'hunter' | 'engineer';
  title: string;
  description: string;
  progress: number;
  target: number;
  reward: readonly [number, number, number];
  ready: boolean;
  claimed: boolean;
}

export interface AchievementSpec {
  id: string;
  title: string;
  unlocked: boolean;
}

export function storySteps(state: SupplyState): StoryStep[] {
  const step1 = state.repaired.size >= RELAYS.length;
  const step2 = state.defenseRewarded || state.defeated.size >= 4;
  const step3 = state.terminalRead && state.wreckSalvaged;
  const step4 = state.kristalSolved;
  const step5 = state.karaCoreFound;
  const step6 = state.kuzeySynced;
  const step7 = state.discoveredSites.has('sinyal-merkezi') || state.signalSent;
  const step8 = state.signalSent;

  return [
    { id: 1, title: 'İlk iletişim kulelerini aktif et', done: step1 },
    { id: 2, title: 'Düşman drone devriyelerini etkisiz hale getir', done: step2 },
    { id: 3, title: 'Araştırma üssü ve enkazdan verileri topla', targetId: !state.terminalRead ? 'arastirma-1' : 'enkaz-1', done: step3 },
    { id: 4, title: 'Kristal Havzası enerji sorununu çöz', targetId: 'kristal-1', done: step4 },
    { id: 5, title: 'Kara Vadi kayıp güç çekirdeğini bul', targetId: 'kara-1', done: step5 },
    { id: 6, title: 'Donmuş Kuzey veri istasyonuna ulaş', targetId: 'kuzey-1', done: step6 },
    { id: 7, title: 'Sinyal Merkezi konumunu keşfet', targetId: 'sinyal-merkezi', done: step7 },
    { id: 8, title: 'Final Muhafızını aş ve son sinyali gönder', targetId: 'sinyal-merkezi', done: step8 },
  ];
}

export function currentStoryStep(state: SupplyState): StoryStep {
  const steps = storySteps(state);
  return steps.find(s => !s.done) ?? steps[steps.length - 1];
}

export function sideQuests(state: SupplyState): SideQuest[] {
  const upgradeCount = Object.values(state.upgrades).reduce((a, b) => a + b, 0);
  const claimed = new Set(state.sideRewards);
  return [
    {
      id: 'salvager',
      title: 'Hurda Uzmanı',
      description: 'Toplam 10 veya daha fazla kaynak topla',
      progress: Math.min(10, state.collected.size),
      target: 10,
      reward: [2, 2, 1],
      ready: state.collected.size >= 10,
      claimed: claimed.has('salvager'),
    },
    {
      id: 'hunter',
      title: 'Devriye Avcısı',
      description: 'En az 5 drone etkisiz hale getir',
      progress: Math.min(5, state.defeated.size),
      target: 5,
      reward: [2, 1, 2],
      ready: state.defeated.size >= 5,
      claimed: claimed.has('hunter'),
    },
    {
      id: 'engineer',
      title: 'Saha Mühendisi',
      description: 'En az 3 araç geliştirmesi satın al',
      progress: Math.min(3, upgradeCount),
      target: 3,
      reward: [3, 2, 2],
      ready: upgradeCount >= 3,
      claimed: claimed.has('engineer'),
    },
  ];
}

export function claimSideQuestReward(state: SupplyState, id: SideQuest['id']): number[] | undefined {
  const quest = sideQuests(state).find(q => q.id === id);
  if (!quest || !quest.ready || quest.claimed) return;
  if (cargoSize(state) >= cargoCapacity(state)) return;
  state.sideRewards.add(id);
  return quest.reward.map((amount, kind) => grantResource(state, kind, amount));
}

export function evaluateAchievements(state: SupplyState): AchievementSpec[] {
  const list: AchievementSpec[] = [
    { id: 'first-relay', title: 'İlk Sinyal', unlocked: state.repaired.size >= 1 },
    { id: 'all-relays', title: 'Ağ Kurucusu', unlocked: state.repaired.size >= RELAYS.length },
    { id: 'explorer', title: 'Kâşif', unlocked: state.discoveredSites.size >= 4 },
    { id: 'defender', title: 'Savunma Hattı', unlocked: state.defenseRewarded },
    { id: 'upgrader', title: 'Modüler Güç', unlocked: Object.values(state.modules).some(Boolean) },
    { id: 'finale', title: 'Son Sinyal Gönderildi', unlocked: state.signalSent },
  ];
  for (const a of list) {
    if (a.unlocked) state.achievements.add(a.id);
  }
  return list.map(a => ({ ...a, unlocked: a.unlocked || state.achievements.has(a.id) }));
}
