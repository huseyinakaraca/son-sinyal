import './styles/main.css';
import { DRIVE_STEP, TOP_SPEED, applySoftRockContacts, createRoverState, recoverRoverPose, stepDrive, wrapAngle, type DriveInput } from './game/drive';
import { Controls } from './game/input';
import { isPortraitMobile, requestLandscapeLock } from './game/orientation';
import { clearCheckpoint, hasCheckpoint, readCheckpoint, writeCheckpoint } from './game/save';
import { readSettings, writeSettings } from './game/settings';
import { setupMenu } from './ui/menu';
import { GameScene } from './render/scene';
import { NearbyObstacles, RELAYS } from './world/obstacles';
import { groundHeight } from './world/terrain';
import { biomeAt, biomeEmAnomaly, biomeEnergyMultiplier, biomeInfo, biomeLavaHazard, biomeTraction, isBeyondFrontier } from './world/biomes';
import { setupWorldMap, type Waypoint } from './ui/worldMap';
import { setupUpgradesUi } from './ui/upgradesUi';
import { setupMissionsUi } from './ui/missionsUi';
import { setupTerminalUi } from './ui/terminalUi';
import { setupRadioUi } from './ui/radioUi';
import { RadioQueue } from './game/radio';
import { currentStoryStep, evaluateAchievements, sideQuests } from './game/story';
import { structuresForSeed } from './world/structures';
import { AudioManager } from './audio/audioManager';
import { engineDrainMultiplier, hazardMultiplier, maxDurabilityFor, maxEnergyFor, radarRangeFor, solarRateMultiplier } from './game/upgrades';
import { capacityPercent, cargoCapacity, RESOURCE_NAMES, ResourceField, cargoSize, collectNearby, drivePower, makeRoom, recoverRoverSupplies, stepSupplies } from './game/supplies';
import { setupMaintenance } from './ui/maintenance';
import { setupCargoUi } from './ui/cargoUi';
import { claimDefenseReward, completeExplorationMission, discoverNearbyStructure, discoverRelay, interactWithStructure, isAtServiceStation, nearestRelay, openNearbyCrate, repairRelay } from './game/mission';
import { createCombatState, resetCombatThreat, stepCombat } from './game/combat';
import { canWaitForDawn, dawnTick, detectChargeSource, estimateChargeRate, estimateChargeSeconds, isEnergyStranded, isInActiveCombat, nearestChargePoint, type ChargeSource } from './game/energy';
import { LORE_LOGS } from './world/structures';
import { ENERGY_CONFIG } from './game/energyConfig';
import { createWeatherState, shelterStatus, stepWeather, weatherEffects } from './game/weather';
import { WEATHER_SPECS, WEATHER_TIMING } from './game/weatherConfig';
import { Radar } from './ui/radar';
import { clockText, nextTick, solarPower } from './game/clock';

const AUTOSTART = 'son-sinyal:autostart';
const DIRECTIONS = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

function coordinate(axis: string, value: number): string {
  const whole = Math.round(value);
  return `${axis} ${whole < 0 ? '-' : '+'}${String(Math.abs(whole)).padStart(4, '0')}`;
}

function start(): void {
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
  } catch {
    // Driving is also available when the browser blocks storage access.
  }
  const isTouch = typeof window.matchMedia === 'function' && window.matchMedia('(any-pointer: coarse)').matches;
  const settings = readSettings(storage, isTouch);
  const audio = new AudioManager(settings.audio);
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  let autostart = false;
  try {
    autostart = sessionStorage.getItem(AUTOSTART) === '1';
    sessionStorage.removeItem(AUTOSTART);
  } catch {
    // Without session storage a new game returns to the menu.
  }
  // Nothing is written until a game is running, so a first visit leaves no save behind.
  let persist = autostart || hasCheckpoint(storage);
  let resetting = false;
  const savedPose = readCheckpoint(storage);
  const { seed, supplies } = savedPose;
  let tick = savedPose.tick;
  const versionEl = document.querySelector<HTMLElement>('#menu-version');
  if (versionEl) versionEl.textContent = 'v' + (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0');
  const clock = document.querySelector<HTMLTimeElement>('#game-clock')!;
  const resources = new ResourceField(seed);
  const obstacles = new NearbyObstacles(seed);
  const rover = createRoverState(savedPose);
  const combat = createCombatState(seed, supplies.defeated);
  const weather = createWeatherState(seed, rover.x, rover.z);
  obstacles.update(rover.x, rover.z);
  recoverRoverPose(rover, obstacles.footprints);
  obstacles.update(rover.x, rover.z);
  if (claimDefenseReward(supplies)) {
    writeCheckpoint(storage, seed, rover, supplies, tick, savedPose.waypoint);
  }
  const previous = { ...rover };
  const drawn = { ...rover };
  const scene = new GameScene(document.querySelector<HTMLElement>('#viewport')!, seed, settings.quality);
  const controls = new Controls(scene.canvas, (dx, dy) => scene.orbit(dx, dy));
  const radar = new Radar(isTouch);
  const drive: DriveInput = { throttle: 0, steer: 0 };
  const poweredDrive: DriveInput = { throttle: 0, steer: 0 };
  const gameEl = document.querySelector<HTMLElement>('.game')!;
  gameEl.dataset.uiScale = settings.uiScale;
  gameEl.dataset.touchSize = settings.touchSize;
  gameEl.dataset.touchHeight = settings.touchHeight;
  const energy = document.querySelector<HTMLMeterElement>('#energy')!;
  const energyRow = document.querySelector<HTMLElement>('#energy-row')!;
  const durabilityRow = document.querySelector<HTMLElement>('#durability-row')!;
  const durability = document.querySelector<HTMLMeterElement>('#durability')!;
  const energyText = document.querySelector('#energy-value')!;
  const durabilityText = document.querySelector('#durability-value')!;
  const biomeLabel = document.querySelector<HTMLElement>('#biome-name')!;
  const waypointEl = document.querySelector<HTMLElement>('#waypoint-readout')!;
  const weatherBanner = document.querySelector<HTMLElement>('#weather-banner')!;
  const hitFlashEl = document.querySelector<HTMLElement>('#hit-flash')!;
  const eventToast = document.querySelector<HTMLElement>('#event-toast')!;
  const missionsBtn = document.querySelector<HTMLButtonElement>('#missions-open')!;
  const radioQueue = new RadioQueue();
  const unreadRadio = new Set<string>();
  const radioUi = setupRadioUi();
  const drainRadio = () => {
    if (radioUi.active || portraitBlocked || menu.open || cargoUi.open || terminalUi.open || maintenance.open || worldMap.open || upgradesUi.open || missionsUi.open || finaleDialog.open || recovery.open) return;
    const item = radioQueue.next();
    if (!item) return;
    if (item.priority <= 1 && isInActiveCombat(combat)) {
      // Re-queue low-priority lore during active combat so critical warnings stay clear.
      supplies.seenRadio.delete(item.id);
      radioQueue.enqueue(item.id, supplies.seenRadio);
      return;
    }
    audio.play('radio');
    supplies.seenRadio.add(item.id);
    checkpoint();
    radioUi.show(item, settings.radioMode, () => {
      checkpoint();
      drainRadio();
    }, isTouch);
  };
  const triggerRadio = (id: string) => {
    if (radioQueue.enqueue(id, supplies.seenRadio)) {
      unreadRadio.add(id);
      drainRadio();
    }
  };
  let toastTimer: number | undefined;
  const showToast = (text: string, tone: 'info' | 'teal' | 'warn' = 'teal', ms = 2600) => {
    eventToast.textContent = text;
    eventToast.className = `toast-${tone}`;
    eventToast.hidden = false;
    if (toastTimer !== undefined) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { eventToast.hidden = true; }, ms);
  };
  const bossBar = document.querySelector<HTMLElement>('#boss-bar')!;
  const bossPhase = document.querySelector<HTMLElement>('#boss-phase')!;
  const bossFill = document.querySelector<HTMLElement>('#boss-fill')!;
  let hitFlashAlpha = 0;
  const powerMode = document.querySelector<HTMLElement>('#power-mode')!;
  const chargePointEl = document.querySelector<HTMLElement>('#charge-point')!;
  const waitDawnButton = document.querySelector<HTMLButtonElement>('#wait-dawn')!;
  const cargo = document.querySelector('#cargo-size')!;
  const counts = document.querySelectorAll('[data-cargo]');
  const status = document.querySelector<HTMLElement>('#supply-status')!;
  const unload = document.querySelector<HTMLButtonElement>('#make-room')!;
  const tutorialTip = document.querySelector<HTMLElement>('#tutorial-tip')!;
  const tutorialSkip = document.querySelector<HTMLButtonElement>('#tutorial-skip')!;
  const rotateOverlay = document.querySelector<HTMLElement>('#rotate-overlay')!;
  const rotateLockBtn = document.querySelector<HTMLButtonElement>('#rotate-lock-btn')!;
  const coarseMedia = typeof window.matchMedia === 'function' ? window.matchMedia('(any-pointer: coarse)') : null;
  let portraitBlocked = false;
  const syncOrientation = () => {
    const blocked = isPortraitMobile(window.innerWidth, window.innerHeight, Boolean(coarseMedia?.matches));
    if (blocked !== portraitBlocked) {
      portraitBlocked = blocked;
      controls.clear();
      rotateOverlay.hidden = !blocked;
      audio.setSuspended(blocked || document.hidden);
      audio.setAmbiencePaused(blocked || menu.open);
      if (!blocked) lastTime = performance.now();
    }
  };
  if (!document.documentElement.requestFullscreen && !('lock' in (window.screen?.orientation ?? {}))) {
    rotateLockBtn.hidden = true;
    rotateOverlay.querySelector('.rotate-sub')!.textContent =
      'Denetim Merkezi’nde Düşey Yön Kilidi’ni kapatın, ardından telefonu yana çevirin.';
  }
  rotateLockBtn.addEventListener('click', () => {
    void requestLandscapeLock();
  });
  const TUTORIAL_KEY = 'son-sinyal:tutorialDone';
  let tutorialDone = false;
  try { tutorialDone = storage?.getItem(TUTORIAL_KEY) === '1'; } catch { /* ignore */ }
  tutorialSkip.addEventListener('click', () => {
    tutorialDone = true;
    tutorialTip.hidden = true;
    try { storage?.setItem(TUTORIAL_KEY, '1'); } catch { /* ignore */ }
  });
  const recovery = document.querySelector<HTMLDialogElement>('#recovery-dialog')!;
  const finaleDialog = document.querySelector<HTMLDialogElement>('#finale-dialog')!;
  document.querySelector('#finale-continue')!.addEventListener('click', () => finaleDialog.close());
  finaleDialog.addEventListener('close', () => controls.clear());
  const recoveryTitle = document.querySelector<HTMLElement>('#recovery-title')!;
  const recoveryDesc = recovery.querySelector<HTMLElement>('p')!;
  const recoveryConfirm = document.querySelector<HTMLButtonElement>('#recovery-confirm')!;
  let pickupMessage = '';
  let pickupUntil = 0;
  let activeChargeSource: ChargeSource = 'none';
  let bossEngaged = false;
  let lastBossPhase = 1;
  let prevBossTelegraph = false;
  let knownAchievements = supplies.achievements.size;
  let waypoint: Waypoint | null = savedPose.waypoint ? { x: savedPose.waypoint.x, z: savedPose.waypoint.z, label: 'İşaret' } : null;

  document.querySelectorAll('.hud-toolbar button, .menu-actions button').forEach(btn => {
    btn.addEventListener('click', () => { audio.play('ui'); });
  });

  document.querySelector('#center-camera')!.addEventListener('click', () => scene.centerCamera());
  const speed = document.querySelector<HTMLElement>('#speed')!;
  const speedFill = document.querySelector<HTMLElement>('#speed-fill')!;
  const bearing = document.querySelector<HTMLElement>('#bearing')!;
  const cardinal = document.querySelector<HTMLElement>('#cardinal')!;
  const coordinateX = document.querySelector<HTMLElement>('#coordinate-x')!;
  const coordinateZ = document.querySelector<HTMLElement>('#coordinate-z')!;

  const updateTelemetry = (now: number) => {
    clock.textContent = clockText(tick);
    const fx = weatherEffects(weather, hazardMultiplier(supplies.modules));
    const emStrength = biomeEmAnomaly(rover.x, rover.z, seed) * hazardMultiplier(supplies.modules);
    const radarScale = (radarRangeFor(supplies.upgrades, supplies.modules) / 60) * fx.radarScale * (1 - emStrength * 0.42);
    radar.update(rover, supplies, resources.sites, combat.enemies, seed, radarScale, (now * 0.0022) % (Math.PI * 2));
    const showWeather = weather.phase !== 'clear';
    weatherBanner.hidden = !showWeather;
    if (showWeather) {
      const spec = WEATHER_SPECS[weather.kind];
      const shelter = shelterStatus(rover, seed);
      weatherBanner.classList.toggle('sheltered', shelter !== 'none');
      weatherBanner.textContent = shelter === 'structure'
        ? `${spec.name} · Yapı sığınağında`
        : shelter === 'safezone'
          ? `${spec.name} · Güvenli alan`
          : weather.phase === 'warning' ? spec.warningText : spec.activeText;
    }
    const boss = combat.enemies.find(e => e.id === 'boss-1');
    const bossNear = boss !== undefined && boss.alive && Math.hypot(boss.x - rover.x, boss.z - rover.z) <= 85;
    bossBar.hidden = !bossNear;
    if (bossNear && boss) {
      bossFill.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
      bossBar.classList.toggle('shielded', boss.shieldActive);
      bossBar.classList.toggle('vulnerable', boss.vulnerableTimer > 0);
      bossPhase.textContent = boss.shieldActive
        ? `Faz ${boss.phase}/3 · Kalkan Aktif`
        : boss.vulnerableTimer > 0
          ? `Faz ${boss.phase}/3 · ÇEKİRDEK AÇIK!`
          : boss.phase === 3
            ? 'Faz 3/3 · AŞIRI YÜK'
            : `Faz ${boss.phase}/3`;
    }
    if (hitFlashAlpha > 0.01) {
      hitFlashAlpha = Math.max(0, hitFlashAlpha - 0.16);
      hitFlashEl.style.opacity = hitFlashAlpha.toFixed(2);
    }
    const maxE = maxEnergyFor(supplies.upgrades, supplies.modules);
    const maxD = maxDurabilityFor(supplies.upgrades);
    energy.max = maxE;
    durability.max = maxD;
    energy.value = supplies.energy;
    durability.value = supplies.durability;
    const ePct = capacityPercent(supplies.energy, maxE);
    const dPct = capacityPercent(supplies.durability, maxD);
    const isDay = solarPower(tick);
    const inCombat = isInActiveCombat(combat);
    const isCharging = activeChargeSource !== 'none';
    const critical = supplies.energy <= ENERGY_CONFIG.criticalThreshold;
    const criticalArmor = dPct <= 25;
    energyRow.classList.toggle('critical', critical);
    energyRow.classList.toggle('charging', isCharging);
    durabilityRow.classList.toggle('critical', criticalArmor);
    energyText.textContent = maxE > 100
      ? `${critical ? '⚠ ' : ''}%${ePct} (${Math.ceil(supplies.energy)}/${maxE})`
      : `${critical ? '⚠ ' : ''}%${ePct}`;
    durabilityText.textContent = maxD > 100
      ? `${criticalArmor ? '⚠ ' : ''}%${dPct} (${Math.ceil(supplies.durability)}/${maxD})`
      : `${criticalArmor ? '⚠ ' : ''}%${dPct}`;

    powerMode.classList.toggle('charging', isCharging);
    powerMode.classList.toggle('night', !isDay && !isCharging);
    const solarMult = solarRateMultiplier(supplies.upgrades);
    const rate = estimateChargeRate(activeChargeSource, solarMult);
    const eta = estimateChargeSeconds(supplies.energy, maxE, activeChargeSource, solarMult);
    const etaText = eta > 0 ? ` · ${eta}s` : '';
    const rateText = rate > 0 ? ` +${rate.toFixed(1).replace('.', ',')}/sn${etaText}` : '';
    if (activeChargeSource === 'station') powerMode.textContent = `Servis${rateText}`;
    else if (activeChargeSource === 'relay') powerMode.textContent = `Kule${rateText}`;
    else if (activeChargeSource === 'solar') powerMode.textContent = `Güneş${rateText}`;
    else powerMode.textContent = isDay ? 'Güneş aktif' : 'Gece';

    const nearestCharge = nearestChargePoint(rover, supplies, seed);
    const chargeDir = DIRECTIONS[Math.round(nearestCharge.bearing / 45) % DIRECTIONS.length];
    const showChargeHint = !isDay || supplies.energy < maxE * 0.9 || activeChargeSource !== 'none';
    chargePointEl.hidden = !showChargeHint;
    chargePointEl.classList.toggle('critical-charge', critical);
    if (showChargeHint) {
      chargePointEl.textContent = `⚡ ${nearestCharge.kind === 'station' ? 'Servis' : nearestCharge.name} · ${Math.round(nearestCharge.distance)} m ${chargeDir}`;
    }
    missionsBtn.classList.toggle('has-reward', sideQuests(supplies).some(q => q.ready && !q.claimed));
    biomeLabel.textContent = biomeInfo(biomeAt(rover.x, rover.z, seed)).name;
    waypointEl.hidden = !waypoint;
    if (waypoint) {
      const wd = Math.hypot(waypoint.x - rover.x, waypoint.z - rover.z);
      const wb = (Math.round(Math.atan2(waypoint.x - rover.x, rover.z - waypoint.z) * 180 / Math.PI) + 360) % 360;
      const wDir = DIRECTIONS[Math.round(wb / 45) % DIRECTIONS.length];
      waypointEl.textContent = `İşaret: ${Math.round(wd)} m · ${wDir} ${wb}°`;
    }

    const waitState = canWaitForDawn(rover, tick, seed, inCombat);
    waitDawnButton.hidden = !waitState.allowed;

    const capacity = cargoCapacity(supplies);
    cargo.textContent = `${cargoSize(supplies)}/${capacity}`;
    unload.hidden = cargoSize(supplies) < capacity;
    if (!unload.hidden) unload.textContent = RESOURCE_NAMES[supplies.cargo[1] ? 1 : supplies.cargo[0] ? 0 : 2] + ' bırak';
    counts.forEach((count, kind) => { count.textContent = String(supplies.cargo[kind]); });
    const message = now < pickupUntil ? pickupMessage
      : supplies.energy < ENERGY_CONFIG.autoDefenseReserve ? 'Kritik enerji · Oto savunma durdu'
      : critical ? 'Uyarı: Enerji kritik seviyede'
      : '';
    status.hidden = !message;
    if (status.textContent !== message) status.textContent = message;
    const degrees = (Math.round(-rover.yaw * 180 / Math.PI) + 360) % 360;
    speed.textContent = String(Math.round(Math.abs(rover.speed) * 3.6)).padStart(2, '0');
    speedFill.style.transform = `scaleX(${Math.abs(rover.speed) / TOP_SPEED})`;
    bearing.textContent = `${String(degrees).padStart(3, '0')}°`;
    cardinal.textContent = DIRECTIONS[Math.round(degrees / 45) % DIRECTIONS.length];
    coordinateX.textContent = coordinate('X', rover.x);
    coordinateZ.textContent = coordinate('Z', rover.z);
  };

  const checkpoint = () => {
    if (persist && !resetting) writeCheckpoint(storage, seed, rover, supplies, tick, waypoint ? { x: waypoint.x, z: waypoint.z } : null);
  };
  const terminalUi = setupTerminalUi(
    () => {
      controls.clear();
      audio.setAmbiencePaused(true);
    },
    () => {
      controls.clear();
      lastTime = performance.now();
    },
    isTouch,
  );
  const cargoUi = setupCargoUi(
    supplies,
    () => controls.clear(),
    () => !menu.open && !maintenance.open && !recovery.open && !worldMap.open && !upgradesUi.open && !missionsUi.open && !finaleDialog.open && !terminalUi.open,
    () => {
      audio.play('ui');
      checkpoint();
      updateTelemetry(performance.now());
    },
  );
  const maintenance = setupMaintenance(supplies, () => controls.clear(), () => {
    checkpoint();
    updateTelemetry(performance.now());
  }, () => !menu.open && !cargoUi.open && !recovery.open && !worldMap.open && !upgradesUi.open && !missionsUi.open && !finaleDialog.open && !terminalUi.open);
  const pinStation = () => {
    const station = structuresForSeed(seed).find(s => s.kind === 'station');
    if (!station) return;
    waypoint = { x: station.x, z: station.z, label: station.name };
    checkpoint();
    showToast('Servis İstasyonu haritada işaretlendi', 'teal', 2400);
    updateTelemetry(performance.now());
  };
  const pinObjective = () => {
    const step = currentStoryStep(supplies);
    const sites = structuresForSeed(seed);
    let tx: number | undefined;
    let tz: number | undefined;
    let label = 'Görev';
    if (step.targetId) {
      const site = sites.find(s => s.id === step.targetId);
      if (site) { tx = site.x; tz = site.z; label = site.name; }
    } else if (step.id === 1) {
      const nextRelay = RELAYS.find(r => !supplies.repaired.has(r.id));
      if (nextRelay) { tx = nextRelay.x; tz = nextRelay.z; label = nextRelay.name; }
    }
    if (tx === undefined || tz === undefined) return;
    waypoint = { x: tx, z: tz, label };
    checkpoint();
    showToast(`Hedef işaretlendi: ${label}`, 'info', 2400);
    updateTelemetry(performance.now());
  };
  const upgradesUi = setupUpgradesUi(
    supplies,
    () => controls.clear(),
    () => !menu.open && !cargoUi.open && !maintenance.open && !worldMap.open && !recovery.open && !missionsUi.open && !finaleDialog.open && !terminalUi.open,
    () => {
      audio.play('upgrade');
      checkpoint();
      updateTelemetry(performance.now());
    },
    () => isAtServiceStation(rover, seed),
    pinStation,
  );
  const missionsUi = setupMissionsUi(
    supplies,
    () => controls.clear(),
    () => !menu.open && !cargoUi.open && !maintenance.open && !worldMap.open && !recovery.open && !upgradesUi.open && !finaleDialog.open && !terminalUi.open,
    () => {
      audio.play('quest');
      checkpoint();
      updateTelemetry(performance.now());
    },
    pinObjective,
    unreadRadio,
    isTouch,
  );
  const worldMap = setupWorldMap(
    seed,
    () => controls.clear(),
    () => !menu.open && !cargoUi.open && !maintenance.open && !recovery.open && !upgradesUi.open && !missionsUi.open && !finaleDialog.open && !terminalUi.open,
    () => ({ pose: rover, supplies, waypoint }),
    wp => {
      waypoint = wp;
      checkpoint();
      updateTelemetry(performance.now());
    },
  );
  const menu = setupMenu({
    hasSave: () => persist,
    quality: () => settings.quality,
    onQuality: quality => {
      settings.quality = quality;
      writeSettings(storage, settings);
      scene.setQuality(quality);
    },
    autoDefense: () => settings.autoDefense,
    onAutoDefense: enabled => {
      settings.autoDefense = enabled;
      writeSettings(storage, settings);
    },
    cameraShake: () => settings.cameraShake,
    onCameraShake: enabled => {
      settings.cameraShake = enabled;
      writeSettings(storage, settings);
    },
    uiScale: () => settings.uiScale,
    onUiScale: scale => {
      settings.uiScale = scale;
      gameEl.dataset.uiScale = scale;
      writeSettings(storage, settings);
    },
    radioMode: () => settings.radioMode,
    onRadioMode: mode => {
      settings.radioMode = mode;
      writeSettings(storage, settings);
    },
    touchSize: () => settings.touchSize,
    onTouchSize: size => {
      settings.touchSize = size;
      gameEl.dataset.touchSize = size;
      writeSettings(storage, settings);
    },
    touchHeight: () => settings.touchHeight,
    onTouchHeight: height => {
      settings.touchHeight = height;
      gameEl.dataset.touchHeight = height;
      writeSettings(storage, settings);
    },
    audio: () => settings.audio,
    onAudio: next => {
      settings.audio = next;
      audio.updateSettings(next);
      writeSettings(storage, settings);
    },
    onNewGame: () => {
      if (!persist) {
        menu.hide();
        return;
      }
      resetting = true;
      clearCheckpoint(storage);
      try {
        sessionStorage.setItem(AUTOSTART, '1');
      } catch {
        // The reload then opens the menu with no save.
      }
      location.reload();
    },
    onOpen: () => {
      controls.clear();
      scene.setCinematic(true);
    },
    onClose: () => {
      persist = true;
      controls.clear();
      tutorialTip.hidden = tutorialDone;
      scene.setCinematic(false);
      lastTime = performance.now();
      if (coarseMedia?.matches) void requestLandscapeLock();
      if (!supplies.seenRadio.has('intro')) triggerRadio('intro');
      else drainRadio();
    },
  });
  unload.addEventListener('click', () => {
    if (makeRoom(supplies, resources.sites, rover, seed) === undefined) {
      const cargoTrigger = document.querySelector<HTMLElement>('.tray-cell[data-cargo-open]');
      cargoTrigger?.click();
      return;
    }
    checkpoint();
    updateTelemetry(performance.now());
  });
  waitDawnButton.addEventListener('click', () => {
    if (!canWaitForDawn(rover, tick, seed, isInActiveCombat(combat)).allowed) return;
    tick = dawnTick();
    resetCombatThreat(combat);
    checkpoint();
    pickupMessage = 'Sabah 06:00 · Güneş panelleri aktif';
    pickupUntil = performance.now() + 2800;
    updateTelemetry(performance.now());
  });
  const repair = (): boolean => {
    const target = nearestRelay(rover, supplies);
    if (!repairRelay(rover, supplies)) return false;
    if (target) scene.emitRelayPulse(target.x, groundHeight(target.x, target.z, seed), target.z);
    audio.play('relay');
    if (settings.cameraShake) scene.addShake(0.14);
    const count = supplies.repaired.size;
    if (count === RELAYS.length) {
      const defenseReward = claimDefenseReward(supplies);
      pickupMessage = defenseReward
        ? 'Savunma görevi tamamlandı · Ödül alındı'
        : `${count}/${RELAYS.length} Röle Aktif · Savunma görevi açıldı`;
      showToast(pickupMessage, 'teal', 3800);
      if (defenseReward) audio.play('quest');
      triggerRadio('all-relays-fixed');
    } else {
      pickupMessage = `${count}/${RELAYS.length} Röle Aktif · Yeni hedef güncellendi`;
      showToast(pickupMessage, 'teal', 3200);
      if (count === 1) triggerRadio('first-relay-fixed');
    }
    pickupUntil = performance.now() + 3000;
    checkpoint();
    updateTelemetry(performance.now());
    return true;
  };
  recovery.addEventListener('cancel', event => event.preventDefault());
  recoveryConfirm.addEventListener('click', () => {
    rover.x = 0;
    rover.z = 0;
    rover.yaw = 0;
    rover.speed = 0;
    rover.steering = 0;
    rover.acceleration = 0;
    rover.yawRate = 0;
    Object.assign(previous, rover);
    Object.assign(drawn, rover);
    recoverRoverSupplies(supplies);
    resetCombatThreat(combat);
    controls.clear();
    recovery.close();
    checkpoint();
    pickupMessage = 'Araç güvenli alana çekildi';
    pickupUntil = performance.now() + 2600;
    lastTime = performance.now();
    updateTelemetry(lastTime);
  });
  const interactSite = () => {
    const crateRes = openNearbyCrate(rover, supplies, seed);
    if (crateRes) {
      if (crateRes.full) {
        showToast('Envanter dolu · Kasa açılamadı', 'warn');
        return true;
      }
      audio.play('pickup');
      scene.emitPickupBurst(crateRes.x, crateRes.y, crateRes.z, 1);
      const parts = crateRes.added
        .map((n, k) => (n ? `+${n} ${RESOURCE_NAMES[k]}` : ''))
        .filter(Boolean)
        .join(', ');
      showToast(`Erzak Kasası: ${parts}`, 'teal', 3200);
      pickupMessage = `Kasa açıldı · ${parts}`;
      pickupUntil = performance.now() + 2600;
      checkpoint();
      updateTelemetry(performance.now());
      return true;
    }
    const result = interactWithStructure(rover, supplies, seed, supplies.readLogs.size);
    if (!result) return false;
    if (result.kind === 'research') {
      if (result.allLogsRead) {
        showToast(`Tüm kayıtlar arşivlendi · ${LORE_LOGS.length}/${LORE_LOGS.length}`, 'teal', 2800);
        return true;
      }
      checkpoint();
      updateTelemetry(performance.now());
      audio.play('quest');
      showToast(
        result.justCompletedAll
          ? `Tüm kayıtlar arşivlendi · ${LORE_LOGS.length}/${LORE_LOGS.length}`
          : `Veri kaydı arşive eklendi (${supplies.readLogs.size}/${LORE_LOGS.length})`,
        'teal',
        result.justCompletedAll ? 3400 : 2200,
      );
      terminalUi.show(result.structure.name, result.logNum ?? supplies.readLogs.size, LORE_LOGS.length, result.message);
      return true;
    }
    checkpoint();
    pickupMessage = result.message;
    pickupUntil = performance.now() + 3200;
    showToast(result.message, result.kind === 'crystalLab' && !supplies.kristalSolved ? 'warn' : 'teal', 3200);
    updateTelemetry(performance.now());
    if (result.openMaintenance && !maintenance.open) {
      document.querySelector<HTMLButtonElement>('#maintenance-open')!.click();
    }
    if (result.finaleTriggered && !finaleDialog.open) {
      audio.play('finale');
      scene.emitFinaleBurst(rover.x, groundHeight(rover.x, rover.z, seed), rover.z);
      const summary = document.querySelector('#finale-summary');
      if (summary) {
        const upgTotal = Object.values(supplies.upgrades).reduce((a, b) => a + b, 0);
        summary.textContent = `Aktif kule: ${supplies.repaired.size}/3 · Etkisiz dron: ${supplies.defeated.size} · Keşfedilen yapı: ${supplies.discoveredSites.size} · Geliştirme: ${upgTotal} · Başarım: ${supplies.achievements.size}`;
      }
      controls.clear();
      finaleDialog.showModal();
    }
    return true;
  };
  radar.button.addEventListener('click', repair);
  radar.siteButton.addEventListener('click', interactSite);
  window.addEventListener('keydown', event => {
    if (!document.querySelector('dialog[open]') && !menu.open && !portraitBlocked && event.code === 'KeyE' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (!repair()) interactSite();
    }
  });
  let lastTime = performance.now();
  window.addEventListener('pagehide', event => {
    checkpoint();
    if (event.persisted) {
      audio.setSuspended(true);
    } else {
      audio.dispose();
      scene.dispose();
    }
  });
  document.addEventListener('visibilitychange', () => {
    lastTime = performance.now();
    audio.setSuspended(document.hidden || portraitBlocked);
    if (document.hidden) checkpoint();
  });
  window.addEventListener('resize', syncOrientation);
  window.addEventListener('orientationchange', () => {
    controls.clear();
    syncOrientation();
  });
  try {
    window.screen?.orientation?.addEventListener('change', () => {
      controls.clear();
      syncOrientation();
    });
  } catch {
    // Unsupported orientation API.
  }
  syncOrientation();

  let accumulator = 0;
  let bumpAmount = 0;
  let lastCollisionAudioAt = -Infinity;
  let telemetryAt = -Infinity;
  let checkpointAt = lastTime;
  const frame = (now: number) => {
    const delta = Math.max(0, Math.min((now - lastTime) / 1000, 0.1));
    lastTime = now;
    const paused = portraitBlocked || cargoUi.open || maintenance.open || worldMap.open || upgradesUi.open || missionsUi.open || finaleDialog.open || recovery.open || terminalUi.open || document.hidden;
    radioUi.tick(delta, paused || menu.open);
    if (paused) {
      tutorialTip.hidden = true;
      audio.setSuspended(portraitBlocked || document.hidden);
      audio.setAmbiencePaused(true);
      requestAnimationFrame(frame);
      return;
    }
    tutorialTip.hidden = menu.open || tutorialDone;
    audio.setSuspended(false);
    audio.setAmbiencePaused(menu.open);
    if (!menu.open) {
      accumulator += delta;
      controls.sample(drive);
    }
    const firing = !menu.open && controls.firing();
    while (!menu.open && accumulator >= DRIVE_STEP) {
      Object.assign(previous, rover);
      obstacles.update(rover.x, rover.z);
      drivePower(supplies, drive, poweredDrive);
      stepWeather(weather, rover, seed, DRIVE_STEP);
      const hazardMult = hazardMultiplier(supplies.modules);
      const wFx = weatherEffects(weather, hazardMult);
      const traction = biomeTraction(rover.x, rover.z, seed) * wFx.tractionScale;
      const fwdX = -Math.sin(rover.yaw);
      const fwdZ = -Math.cos(rover.yaw);
      const hAhead = groundHeight(rover.x + fwdX * 1.1, rover.z + fwdZ * 1.1, seed);
      const hBehind = groundHeight(rover.x - fwdX * 1.1, rover.z - fwdZ * 1.1, seed);
      const slope = (hAhead - hBehind) / 2.2;
      const impact = stepDrive(rover, poweredDrive, DRIVE_STEP, obstacles.footprints, traction, slope);
      bumpAmount = Math.max(bumpAmount * 0.9, applySoftRockContacts(rover, obstacles.softRocks, DRIVE_STEP));
      const emDrain = biomeEmAnomaly(rover.x, rover.z, seed) * hazardMult;
      const fired = stepCombat(combat, rover, supplies, firing, obstacles.rocks, seed, DRIVE_STEP, settings.autoDefense, obstacles.solidCylinders);
      const inCombat = isInActiveCombat(combat);
      const canSolar = solarPower(tick) && !fired && combat.turret.cooldown <= 0;
      activeChargeSource = detectChargeSource(rover, supplies, seed, inCombat, canSolar, drive.throttle, rover.speed);
      const solarBoost = activeChargeSource === 'solar' ? solarRateMultiplier(supplies.upgrades) - 1 : 0;
      stepSupplies(
        supplies,
        drive.throttle,
        impact,
        DRIVE_STEP,
        canSolar,
        Math.abs(rover.speed) / TOP_SPEED,
        activeChargeSource,
        biomeEnergyMultiplier(rover.x, rover.z, seed) * wFx.energyMult * engineDrainMultiplier(supplies.upgrades) + emDrain * 1.6,
      );
      if (solarBoost > 0 && drive.throttle === 0 && activeChargeSource === 'solar') {
        supplies.energy = Math.min(maxEnergyFor(supplies.upgrades, supplies.modules), supplies.energy + ENERGY_CONFIG.solarChargeRate * solarBoost * DRIVE_STEP);
      }
      const lavaDmg = biomeLavaHazard(rover.x, rover.z, seed) * hazardMult + wFx.hullDps;
      if (lavaDmg > 0 && supplies.durability > WEATHER_TIMING.durabilityFloor) {
        supplies.durability = Math.max(WEATHER_TIMING.durabilityFloor, supplies.durability - lavaDmg * DRIVE_STEP);
      }
      if (isBeyondFrontier(rover.x, rover.z)) {
        const dist = Math.hypot(rover.x, rover.z);
        rover.x = (rover.x / dist) * 639;
        rover.z = (rover.z / dist) * 639;
        rover.speed *= 0.5;
        pickupMessage = 'Sinyal sınırına ulaştın · Geri dön';
        pickupUntil = now + 2200;
      }
      tick = nextTick(tick);
      if (combat.events.length) {
        scene.emitCombatEvents(combat.events);
        let saveNeeded = false;
        for (const ev of combat.events) {
          if (ev.type === 'shot') audio.play(ev.fromPlayer ? 'turret' : 'drone');
          else if (ev.type === 'hit' && ev.isPlayer) {
            audio.play('damage');
            if (ev.sourceX !== undefined && ev.sourceZ !== undefined) {
              const dx = ev.sourceX - rover.x;
              const dz = ev.sourceZ - rover.z;
              const rel = ((Math.atan2(dx, -dz) + rover.yaw) * 180 / Math.PI + 540) % 360 - 180;
              hitFlashEl.dataset.dir = Math.abs(rel) > 120 ? 'back' : rel < -40 ? 'left' : rel > 40 ? 'right' : 'front';
            }
            hitFlashAlpha = 0.85;
            if (settings.cameraShake) scene.addShake(0.24);
            saveNeeded = true;
          } else if (ev.type === 'hit' && !ev.isPlayer) {
            if (ev.hitKind === 'shield') audio.play('hit_shield');
            else if (ev.hitKind === 'crit') audio.play('hit_crit');
            else if (ev.hitKind !== 'world') audio.play('hit_enemy');
          }
          else if (ev.type === 'phase') {
            lastBossPhase = ev.phase ?? lastBossPhase;
            const bossUnit = combat.enemies.find(e => e.id === 'boss-1');
            if (bossUnit) scene.emitBossPhaseBurst(bossUnit.x, bossUnit.y, bossUnit.z, lastBossPhase);
            audio.play('boss_phase');
            if (settings.cameraShake) scene.addShake(0.32);
            showToast(`Final Muhafızı · Faz ${ev.phase}/3!`, 'warn', 3200);
          } else if (ev.type === 'destroyed') {
            audio.play('explosion');
            if (settings.cameraShake) scene.addShake(ev.kind === 'boss' ? 0.42 : 0.18);
            const label = ev.kind === 'boss' ? 'Final Muhafızı' : ev.kind === 'guardian' ? 'Muhafız' : 'Gözcü';
            const lootText = ev.loot.length
              ? ' · +' + ev.loot.map(k => RESOURCE_NAMES[k]).join(', ')
              : ' · Envanter dolu';
            pickupMessage = `${label} imha edildi${lootText}`;
            pickupUntil = now + 2600;
            const reward = claimDefenseReward(supplies);
            if (reward) {
              pickupMessage = 'Savunma görevi tamamlandı · Ödül alındı';
              pickupUntil = now + 3800;
            }
            saveNeeded = true;
          }
        }
        if (saveNeeded) checkpoint();
      }
      resources.update(rover.x, rover.z);
      const pickup = collectNearby(supplies, resources.sites, rover);
      const discovered = discoverRelay(rover, supplies);
      const discoveredSite = discoverNearbyStructure(rover, supplies, seed);
      const expReward = completeExplorationMission(rover, supplies, seed);
      const curBiome = biomeAt(rover.x, rover.z, seed);
      if (curBiome !== 'kizil') triggerRadio(`biome-${curBiome}`);
      if (combat.enemies.some(e => e.alive && e.ai === 'alert')) triggerRadio('first-enemy');
      if (discovered) triggerRadio('first-relay-near');
      if (expReward) {
        audio.play('quest');
        pickupMessage = 'Keşif görevi tamamlandı · Ödül alındı';
        pickupUntil = now + 4200;
        showToast(pickupMessage, 'teal', 3800);
        checkpoint();
      } else if (discoveredSite) {
        audio.play('quest');
        pickupMessage = `Keşfedildi: ${discoveredSite.name}`;
        pickupUntil = now + 3000;
        showToast(pickupMessage, 'info', 2800);
        checkpoint();
      } else if (pickup) {
        audio.play('pickup');
        scene.emitPickupBurst(pickup.x, groundHeight(pickup.x, pickup.z, seed), pickup.z, pickup.kind);
        pickupMessage = `+1 ${RESOURCE_NAMES[pickup.kind]}`;
        pickupUntil = now + 2000;
        showToast(pickupMessage, 'teal', 1900);
        checkpoint();
      } else if (impact > 3 || discovered) {
        if (impact > 3 && now - lastCollisionAudioAt > 350) {
          lastCollisionAudioAt = now;
          audio.play(impact > 5.2 ? 'collision_heavy' : 'collision');
          if (settings.cameraShake) scene.addShake(Math.min(0.22, (impact - 3) * 0.03));
        }
        checkpoint();
      }
      const bossUnit = combat.enemies.find(e => e.id === 'boss-1');
      if (bossUnit && bossUnit.alive) {
        if (!bossEngaged && (bossUnit.ai === 'alert' || bossUnit.ai === 'chase' || bossUnit.ai === 'attack')) {
          bossEngaged = true;
          audio.play('boss_phase');
          showToast('Final Muhafızı devreye girdi!', 'warn', 3400);
        }
        const teleNow = bossUnit.telegraphTimer > 0;
        if (teleNow && !prevBossTelegraph) audio.play('telegraph');
        prevBossTelegraph = teleNow;
      }
      const energyStranded = isEnergyStranded(supplies, tick, activeChargeSource, rover, seed, inCombat);
      if ((supplies.durability <= 0 || energyStranded) && !recovery.open) {
        controls.clear();
        checkpoint();
        updateTelemetry(now);
        if (supplies.durability <= 0) {
          recoveryTitle.textContent = 'Araç devre dışı';
          recoveryDesc.textContent = 'Araç ağır hasar aldı ve hareket edemiyor. İlerlemen, kaynakların ve aktif kulelerin korunarak güvenli başlangıç alanına çekilecek.';
        } else {
          recoveryTitle.textContent = 'Enerji tükendi';
          recoveryDesc.textContent = 'Gece şarj erişimi olmadan akü boşaldı. İlerlemen ve envanterin korunarak güvenli başlangıç alanına çekilip acil şarj uygulanacak.';
        }
        recovery.showModal();
        accumulator = 0;
        break;
      }
      accumulator -= DRIVE_STEP;
    }
    const alpha = accumulator / DRIVE_STEP;
    drawn.x = previous.x + (rover.x - previous.x) * alpha;
    drawn.z = previous.z + (rover.z - previous.z) * alpha;
    drawn.yaw = previous.yaw + wrapAngle(rover.yaw - previous.yaw) * alpha;
    drawn.speed = previous.speed + (rover.speed - previous.speed) * alpha;
    drawn.steering = previous.steering + (rover.steering - previous.steering) * alpha;
    drawn.acceleration = rover.acceleration;
    drawn.yawRate = rover.yawRate;
    audio.updateContinuous(
      Math.abs(rover.speed) / TOP_SPEED,
      biomeAt(rover.x, rover.z, seed),
      weather.intensity,
      weather.kind,
      rover.acceleration,
      rover.speed < -0.4,
    );
    scene.draw(drawn, delta, obstacles.rocks, resources.sites, supplies.collected, supplies.repaired, tick, combat, activeChargeSource !== 'none', weather, supplies.modules, supplies, bumpAmount, obstacles.solidCylinders);
    bumpAmount = Math.max(0, bumpAmount - delta * 2.5);

    if (now - telemetryAt >= 80) {
      if (radioQueue.size > 0) drainRadio();
      evaluateAchievements(supplies);
      if (supplies.achievements.size > knownAchievements) {
        knownAchievements = supplies.achievements.size;
        audio.play('achievement');
        showToast('Yeni başarım açıldı!', 'teal', 2800);
      }
      updateTelemetry(now);
      telemetryAt = now;
    }
    if (now - checkpointAt >= 3000) {
      checkpoint();
      checkpointAt = now;
    }
    requestAnimationFrame(frame);
  };
  if (!autostart) menu.show();
  else if (!supplies.seenRadio.has('intro')) triggerRadio('intro');
  requestAnimationFrame(frame);
}

try {
  start();
} catch (error) {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#game-error')!;
  message.textContent = 'Sahne başlatılamadı. WebGL 2 destekleyen ve donanım hızlandırması açık bir tarayıcıyla yeniden dene.';
  message.hidden = false;
}
