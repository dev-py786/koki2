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
  endingThawedCity: HTMLImageElement;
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
  endingRobotAlt: HTMLImageElement;
}

function loadImg(src: string, onLoad?: () => void): HTMLImageElement {
  const img = new Image();
  img.decoding = "async";
  if (onLoad) {
    img.addEventListener("load", onLoad, { once: true });
  }
  img.src = src;
  return img;
}

export function createGameAssets(onAnyLoaded?: () => void): GameAssets {
  const pending: Promise<void>[] = [];
  const track = (src: string): HTMLImageElement => {
    const img = loadImg(src, onAnyLoaded);
    pending.push(
      new Promise((resolve) => {
        if (img.complete && img.naturalWidth > 0) resolve();
        else {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }
      }),
    );
    return img;
  };

  const assets: GameAssets = {
    ready: false,
    titleBackdrop: track("/assets/aistudio/_1___0acdeccf.png"),
    endingSunrise: track("/assets/aistudio/_2__4c3c779c.png"),
    endingThawedCity: track("/assets/aistudio/Sunrise_Over_the_Clockwork_City_fe6a195e.png"),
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
    endingRobotAlt: track("/sprites/ending_robot_alt.png"),
  };

  Promise.all(pending).then(() => {
    assets.ready = true;
    onAnyLoaded?.();
  });

  return assets;
}

export function isImgOk(img: HTMLImageElement | undefined): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}
