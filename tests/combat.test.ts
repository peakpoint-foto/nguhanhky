import test from "node:test";
import assert from "node:assert/strict";
import { CombatSystem, SKILL } from "../packages/server/src/combat.ts";
import { World } from "../packages/server/src/world.ts";

function setup() {
  const system = new CombatSystem(new World());
  const attacker = system.addEntity({ id: 1, x: 0, y: 0, hp: 100, maxHp: 100, flat: 8, bp: 1000, defensePercent: 0, atkSpeedPct: 43 });
  const target = system.addEntity({ id: 2, x: 100, y: 0, hp: 600, maxHp: 600, defensePercent: 20 });
  return { system, attacker, target };
}

test("basic attack hits once for 48 at active tick", () => {
  const { system, target } = setup();
  assert.equal(system.startCast(1, SKILL.BASIC, 0).ok, true);
  const events = [...system.tickOnce(), ...system.tickOnce(), ...system.tickOnce()];
  assert.equal(events.length, 1);
  assert.equal(events[0].damage, 48);
  assert.equal(target.hp, 552);
  for (let index = 0; index < 12; index += 1) assert.equal(system.tickOnce().length, 0);
  assert.equal(target.hp, 552);
});

test("basic attack misses outside the arc", () => {
  const { system, target } = setup();
  target.x = -100;
  assert.equal(system.startCast(1, SKILL.BASIC, 0).ok, true);
  const events = [...system.tickOnce(), ...system.tickOnce(), ...system.tickOnce()];
  assert.equal(events.length, 0);
  assert.equal(target.hp, 600);
});

test("Trảm Phong costs mana, deals 140 and chills 60", () => {
  const system = new CombatSystem(new World());
  const attacker = system.addEntity({ id: 1, x: 0, y: 0, hp: 100, maxHp: 100, flat: 0, bp: 0, defensePercent: 0 });
  const target = system.addEntity({ id: 2, x: 150, y: 0, hp: 600, maxHp: 600, defensePercent: 0 });
  assert.equal(system.startCast(1, SKILL.TRAM_PHONG, 0).ok, true);
  assert.equal(attacker.mana, 75);
  let events = [];
  for (let index = 0; index < 10; index += 1) events.push(...system.tickOnce());
  assert.equal(events.length, 1);
  assert.equal(events[0].damage, 140);
  assert.equal(events[0].chillTicks, 60);
  assert.equal(target.hp, 460);
});

test("cooldown blocks a second Trảm", () => {
  const { system } = setup();
  assert.equal(system.startCast(1, SKILL.TRAM_PHONG, 0).ok, true);
  for (let index = 0; index < 16; index += 1) system.tickOnce();
  assert.equal(system.startCast(1, SKILL.TRAM_PHONG, 0).error, "COOLDOWN");
});

test("hitstun interrupts an enemy windup", () => {
  const { system, target } = setup();
  target.x = 50;
  assert.equal(system.startCast(2, SKILL.BASIC, Math.PI).ok, true);
  assert.equal(system.startCast(1, SKILL.BASIC, 0).ok, true);
  system.tickOnce();
  system.tickOnce();
  system.tickOnce();
  assert.equal(target.phase, "HITSTUNNED");
  assert.equal(target.skillId, 0);
});

test("Khinh Công moves 240 WU over five ticks and costs 40 stamina", () => {
  const system = new CombatSystem(new World());
  const player = system.addEntity({ id: 1, x: 0, y: 100, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100 });
  assert.equal(system.startDash(1, 0).ok, true);
  for (let index = 0; index < 5; index += 1) system.tickOnce();
  assert.equal(player.x, 240);
  assert.equal(player.stamina, 60);
});

test("safe zone prevents damage", () => {
  const { system, target } = setup();
  target.safeZone = true;
  assert.equal(system.startCast(1, SKILL.BASIC, 0).ok, true);
  const events = [...system.tickOnce(), ...system.tickOnce(), ...system.tickOnce()];
  assert.equal(events.length, 0);
  assert.equal(target.hp, 600);
});
