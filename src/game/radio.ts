import type { SupplyState } from './supplies';

export interface RadioBroadcast {
  id: string;
  sender: string;
  title: string;
  text: string;
  touchText?: string;
  priority: number;
}

export const RADIO_BROADCASTS: readonly RadioBroadcast[] = [
  {
    id: 'intro',
    sender: 'HAT 03 · OTO-BRİFİNG',
    title: 'Görev Başlangıcı',
    text: 'Büyük fırtına üç röle kulesini devre dışı bıraktı. Kuzeyden zayıf bir yankı alınıyor; ilk kuleyi onararak hattı aç.',
    priority: 1,
  },
  {
    id: 'first-relay-near',
    sender: 'KIZIL RÖLE · YANKI',
    title: 'Zayıf Sinyal',
    text: '...çatırtı... enerji hattı kesik... metal ve elektronik parça ile E tuşuna basıp bağlantıyı kur...',
    touchText: '...çatırtı... enerji hattı kesik... metal ve elektronik parça ile Onar düğmesine dokunup bağlantıyı kur...',
    priority: 2,
  },
  {
    id: 'first-relay-fixed',
    sender: 'MERKEZ · KAYIT',
    title: 'Hat 03 Çevrimiçi',
    text: 'İlk röle ışını gökyüzüne ulaştı! Diğer kuleleri de aktif ettiğinde kuzeydeki kaynağın izi netleşecek.',
    priority: 3,
  },
  {
    id: 'all-relays-fixed',
    sender: 'MERKEZ · UYARI',
    title: 'Ağ Yeniden Bağlandı',
    text: 'Tüm röleler devrede. Ancak bölgedeki devriye dronları saldırgan moda geçti; taretini hazır tut.',
    priority: 3,
  },
  {
    id: 'first-enemy',
    sender: 'SAVUNMA SENSÖRÜ',
    title: 'Dron Tehdidi',
    text: 'Eski güvenlik dronları herkesi düşman sayıyor. Otomatik savunma aktif; Space veya Ateş düğmesiyle destek ateşi açabilirsin.',
    touchText: 'Eski güvenlik dronları herkesi düşman sayıyor. Otomatik savunma aktif; Ateş düğmesiyle destek ateşi açabilirsin.',
    priority: 2,
  },
  {
    id: 'biome-kristal',
    sender: 'SEKTÖR TARAYICI',
    title: 'Kristal Havzası',
    text: 'Yüksek elektromanyetik parazit tespit edildi. Pilonlara yaklaşırsan radar dalgalanabilir; Çevre Kalkanı fayda sağlar.',
    priority: 1,
  },
  {
    id: 'biome-kara',
    sender: 'SEKTÖR TARAYICI',
    title: 'Kara Vadi',
    text: 'Yüzey ısısı kritik seviyede. Lav çatlaklarından uzak dur; kayıp güç çekirdeği bu bölgede olabilir.',
    priority: 1,
  },
  {
    id: 'biome-kuzey',
    sender: 'SEKTÖR TARAYICI',
    title: 'Donmuş Kuzey',
    text: 'Buzlu zeminde çekiş düşük, soğuk enerji tüketimini artırıyor. Son veri istasyonu bu sektörde bekliyor.',
    priority: 1,
  },
];

const BROADCAST_MAP = new Map<string, RadioBroadcast>(RADIO_BROADCASTS.map(b => [b.id, b]));

export function getRadioBroadcast(id: string): RadioBroadcast | undefined {
  return BROADCAST_MAP.get(id);
}

export function getRadioText(broadcast: RadioBroadcast, isTouch: boolean): string {
  return isTouch && broadcast.touchText ? broadcast.touchText : broadcast.text;
}

export function radioDurationMs(text: string, mode: 'normal' | 'long' | 'manual' = 'normal'): number {
  if (mode === 'manual') return Number.POSITIVE_INFINITY;
  const normal = Math.max(7500, Math.min(15000, Math.round(text.length * 74 + 3200)));
  return mode === 'long' ? Math.round(normal * 1.45) : normal;
}

// Marks already-passed milestones as seen on legacy or completed saves so reloads never spam.
export function seedSeenForProgress(state: SupplyState): void {
  if (state.signalSent || state.explorationRewarded || state.defenseRewarded || state.repaired.size > 0) {
    state.seenRadio.add('intro');
    state.seenRadio.add('first-relay-near');
  }
  if (state.repaired.size >= 1) state.seenRadio.add('first-relay-fixed');
  if (state.repaired.size >= 3 || state.defenseRewarded || state.signalSent) state.seenRadio.add('all-relays-fixed');
  if (state.defeated.size > 0 || state.defenseRewarded || state.signalSent) state.seenRadio.add('first-enemy');
  if (state.kristalSolved || state.signalSent) state.seenRadio.add('biome-kristal');
  if (state.karaCoreFound || state.signalSent) state.seenRadio.add('biome-kara');
  if (state.kuzeySynced || state.signalSent) state.seenRadio.add('biome-kuzey');
}

export class RadioQueue {
  private readonly queue: RadioBroadcast[] = [];
  private readonly queuedIds = new Set<string>();

  enqueue(id: string, seen: Set<string>): boolean {
    if (seen.has(id) || this.queuedIds.has(id)) return false;
    const item = BROADCAST_MAP.get(id);
    if (!item) return false;
    seen.add(id);
    this.queuedIds.add(id);
    // Insert by descending priority while preserving FIFO order inside same priority.
    const idx = this.queue.findIndex(q => q.priority < item.priority);
    if (idx === -1) this.queue.push(item);
    else this.queue.splice(idx, 0, item);
    return true;
  }

  next(): RadioBroadcast | undefined {
    const item = this.queue.shift();
    if (item) this.queuedIds.delete(item.id);
    return item;
  }

  get size(): number {
    return this.queue.length;
  }

  clear(): void {
    this.queue.length = 0;
    this.queuedIds.clear();
  }
}
