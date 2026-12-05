export interface HeroFrames {
  idle: HTMLImageElement[];
  walk: HTMLImageElement[];
  jumpPrep: HTMLImageElement;
  jumpAir: HTMLImageElement;
  land: HTMLImageElement;
  climb: HTMLImageElement[];
  hurt: HTMLImageElement[];
}

export interface GameAssets {
  ready: boolean;
  titleBackdrop: HTMLImageElement;
  endingSunrise: HTMLImageElement;
  endingFrames: HTMLImageElement[];
  chBg: HTMLImageElement[];
  hero: HeroFrames;
  citizenSleep: HTMLImageElement;
  citizenAwake: HTMLImageElement;
  drone: HTMLImageElement;
  barrel: HTMLImageElement;
  oilDrop: HTMLImageElement;
  savePedestal: HTMLImageElement;
  memoryShard: HTMLImageElement;
  steamValve: HTMLImageElement;
  icicle: HTMLImageElement;
  sunKey: HTMLImageElement;
  astrolabeCrest: HTMLImageElement;
  brassPlate: HTMLImageElement;
  // Phase 2 environment, props & traps
  tileBrass: HTMLImageElement;
  tileStone: HTMLImageElement;
  tileIce: HTMLImageElement;
  tileBridge: HTMLImageElement;
  railingBrass: HTMLImageElement;
  railingIron: HTMLImageElement;
  gateLocked: HTMLImageElement;
  gateOpen: HTMLImageElement;
  consoleDormant: HTMLImageElement;
  consoleActive: HTMLImageElement;
  dryGear: HTMLImageElement;
  springPad: HTMLImageElement;
  ladderSegment: HTMLImageElement;
  frostSpikes: HTMLImageElement;
  pendulumSaw: HTMLImageElement;
  frostBolt: HTMLImageElement;
  truthSeal: HTMLImageElement;
  // Phase 3 assets (solar robots, oiled gear, ending scene sprites)
  oiledGear: HTMLImageElement;
  solarRobotSleep: HTMLImageElement;
  solarRobotAwake: HTMLImageElement;
  heroRest: HTMLImageElement;
  endingSunOrb: HTMLImageElement;
  // Chapter-themed exit portals & ceiling pendulum bracket
  gateChapters: HTMLImageElement[];
  pendulumMount: HTMLImageElement;
  // Stuck key + socket & hero power-down sequence
  sunKeyStuck: HTMLImageElement;
  sunSocket: HTMLImageElement;
  sunKeyBlade: HTMLImageElement;
  heroShutoff: HTMLImageElement[];
}

import { ENDING_ART } from "./endingArt";

function loadImg(src: string, onLoad?: () => void): HTMLImageElement {
  const img = new Image();
  img.decoding = "async";
  if (onLoad) {
    img.addEventListener("load", onLoad, { once: true });
  }
  img.src = src;
  return img;
}

export function createGameAssets(
  onAnyLoaded?: () => void,
  onProgress?: (loaded: number, total: number, ready: boolean) => void,
): GameAssets {
  const pending: Promise<void>[] = [];
  let doneCount = 0;
  let totalCount = 0;

  const notify = () => {
    onAnyLoaded?.();
    onProgress?.(doneCount, Math.max(1, totalCount), doneCount >= totalCount);
  };

  const track = (src: string): HTMLImageElement => {
    totalCount += 1;
    const img = loadImg(src);
    pending.push(
      new Promise((resolve) => {
        const finish = () => {
          doneCount += 1;
          notify();
          resolve();
        };
        if (img.complete && img.naturalWidth > 0) {
          finish();
        } else {
          img.addEventListener("load", finish, { once: true });
          img.addEventListener("error", finish, { once: true });
        }
      }),
    );
    return img;
  };

  // Ending story paintings: webp preferred, automatic .png fallback (never blocks the progress bar)
  const endingFrames: HTMLImageElement[] = ENDING_ART.map((f) => {
    totalCount += 1;
    const img = new Image();
    img.decoding = "async";
    img.src = f.src;
    pending.push(
      new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          doneCount += 1;
          notify();
          resolve();
        };
        img.addEventListener(
          "error",
          () => {
            if (settled) return;
            const pngSrc = f.src.replace(/\.webp$/, ".png");
            if (!img.src.endsWith(pngSrc)) {
              img.src = pngSrc;
              return;
            }
            settled = true;
            finish();
          },
        );
        img.addEventListener(
          "load",
          () => {
            if (settled) return;
            settled = true;
            finish();
          },
        );
      }),
    );
    return img;
  });

  const assets: GameAssets = {
    ready: false,
    titleBackdrop: track("/assets/aistudio/_1___0acdeccf.png"),
    endingSunrise: track("/assets/aistudio/_2__4c3c779c.png"),
    endingFrames,
    chBg: [
      track("/assets/aistudio/_3___6a6052e0.png"),
      track("/assets/aistudio/_4__ca255a92.png"),
      track("/assets/aistudio/_5__46cdd96a.png"),
      track("/assets/aistudio/_6___f9887922.png"),
      track("/assets/aistudio/_7___b9224d2f.png"),
      track("/assets/aistudio/_8__3c82e6ba.png"),
    ],
    hero: {
      idle: [
        track("/sprites/hero_idle_0.png"),
        track("/sprites/hero_idle_1.png"),
        track("/sprites/hero_idle_2.png"),
        track("/sprites/hero_idle_3.png"),
      ],
      walk: [
        track("/sprites/hero_walk_0.png"),
        track("/sprites/hero_walk_1.png"),
        track("/sprites/hero_walk_2.png"),
        track("/sprites/hero_walk_3.png"),
      ],
      jumpPrep: track("/sprites/hero_jump_prep.png"),
      jumpAir: track("/sprites/hero_jump_air.png"),
      land: track("/sprites/hero_land.png"),
      climb: [
        track("/sprites/hero_climb_0.png"),
        track("/sprites/hero_climb_1.png"),
      ],
      hurt: [
        track("/sprites/hero_hurt_0.png"),
        track("/sprites/hero_hurt_1.png"),
        track("/sprites/hero_hurt_2.png"),
        track("/sprites/hero_hurt_3.png"),
      ],
    },
    citizenSleep: track("/sprites/citizen_sleep.png"),
    citizenAwake: track("/sprites/citizen_awake.png"),
    drone: track("/sprites/drone.png"),
    barrel: track("/sprites/barrel.png"),
    oilDrop: track("/sprites/oil_drop.png"),
    savePedestal: track("/sprites/save_pedestal.png"),
    memoryShard: track("/sprites/memory_shard.png"),
    steamValve: track("/sprites/steam_valve.png"),
    icicle: track("/sprites/icicle.png"),
    sunKey: track("/sprites/sun_key.png"),
    astrolabeCrest: track("/sprites/astrolabe_crest.png"),
    brassPlate: track("/assets/aistudio/_17__e8eabf79.png"),
    tileBrass: track("/sprites/tile_brass.png"),
    tileStone: track("/sprites/tile_stone.png"),
    tileIce: track("/sprites/tile_ice.png"),
    tileBridge: track("/sprites/tile_bridge.png"),
    railingBrass: track("/sprites/railing_brass.png"),
    railingIron: track("/sprites/railing_iron.png"),
    gateLocked: track("/sprites/gate_locked.png"),
    gateOpen: track("/sprites/gate_open.png"),
    consoleDormant: track("/sprites/console_dormant.png"),
    consoleActive: track("/sprites/console_active.png"),
    dryGear: track("/sprites/dry_gear.png"),
    springPad: track("/sprites/spring_pad.png"),
    ladderSegment: track("/sprites/ladder_segment.png"),
    frostSpikes: track("/sprites/frost_spikes.png"),
    pendulumSaw: track("/sprites/pendulum_saw.png"),
    frostBolt: track("/sprites/frost_bolt.png"),
    truthSeal: track("/sprites/truth_seal.png"),
    oiledGear: track("/sprites/oiled_gear.png"),
    solarRobotSleep: track("/sprites/solar_robot_sleep.png"),
    solarRobotAwake: track("/sprites/solar_robot_awake.png"),
    heroRest: track("/sprites/hero_rest.png"),
    endingSunOrb: track("/sprites/ending_sun_orb.png"),
    gateChapters: [
      track("/sprites/gate_ch1.png"),
      track("/sprites/gate_ch2.png"),
      track("/sprites/gate_ch3.png"),
      track("/sprites/gate_ch4.png"),
      track("/sprites/gate_ch5.png"),
    ],
    pendulumMount: track("/sprites/pendulum_mount.png"),
    sunKeyStuck: track("/sprites/sun_key_stuck.png"),
    sunSocket: track("/sprites/sun_socket.png"),
    sunKeyBlade: track("/sprites/sun_key_blade.png"),
    heroShutoff: [
      track("/sprites/hero_shutoff_0.png"),
      track("/sprites/hero_shutoff_1.png"),
      track("/sprites/hero_shutoff_2.png"),
      track("/sprites/hero_shutoff_3.png"),
    ],
  };

  // Preload DOM UI button/HUD assets too so the title & controls never pop in late
  for (const uiSrc of [
    "/sprites/btn_primary.png",
    "/sprites/btn_ghost.png",
    "/sprites/hud_bar_frame.png",
    "/sprites/hud_heart.png",
    "/sprites/hud_key_on.png",
    "/sprites/hud_key_off.png",
    "/sprites/touch_left.png",
    "/sprites/touch_right.png",
    "/sprites/touch_up.png",
    "/sprites/touch_interact.png",
    "/sprites/touch_pause.png",
    "/sprites/touch_settings.png",
    "/sprites/touch_sound.png",
    "/sprites/touch_home.png",
    "/sprites/puzzle_vial_0.png",
    "/sprites/puzzle_vial_1.png",
    "/sprites/puzzle_vial_2.png",
    "/sprites/puzzle_vial_3.png",
    "/sprites/puzzle_vial_4.png",
  ]) {
    track(uiSrc);
  }

  Promise.all(pending).then(() => {
    assets.ready = true;
    onAnyLoaded?.();
    onProgress?.(totalCount, totalCount, true);
  });

  return assets;
}

export function isImgOk(img: HTMLImageElement | undefined): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}
