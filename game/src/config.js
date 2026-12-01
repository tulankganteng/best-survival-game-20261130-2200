// Emberwild — tuning numbers in one place. Every value here is a design
// choice for the survival loop: gather, eat, build, survive the night.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 480;
export const WORLD_W = 2200;
export const WORLD_H = 1400;

// One full day (dawn to dawn) lasts this long in real seconds.
export const DAY_SECONDS = 90;
// Fraction of the day that is daylight: [0, DAYLIGHT_END) is day.
export const DAYLIGHT_END = 0.58;

export const PLAYER_SPEED = 178;
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 86;
// Seconds of holding E on one resource node before it pays out.
export const GATHER_TIME = 0.5;

export const TREE_WOOD = 3;
export const TREE_HITS = 3;
export const ROCK_STONE = 2;
export const ROCK_HITS = 3;
export const BUSH_BERRIES = 2;
export const BUSH_REGROW_SECONDS = 45;

export const CAMPFIRE_COST = { wood: 3, stone: 2 };
export const WALL_COST = { wood: 4 };
// Wolves will not step inside this radius of a lit campfire.
export const FIRE_RADIUS = 175;
export const FIRE_WARM_RADIUS = 230;

export const AXE_RANGE = 62;
export const AXE_ARC = 1.9;
export const AXE_DAMAGE = 1;
export const WOLF_HP = 3;
export const WOLF_SPEED = 132;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_COOLDOWN = 1.1;

export const HUNGER_DRAIN = 0.62; // per second while awake and away from fire
export const HUNGER_DRAIN_BY_FIRE = 0.3;
export const BERRY_FOOD = 24;
export const MEAT_FOOD = 20;
export const MEAT_HEAL = 6;
export const STARVE_DAMAGE = 2.2; // hp per second at zero hunger
export const FIRE_HEAL = 1.6; // hp per second while warm and fed

export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;

export const BEST_KEY = 'emberwild-best-days';
