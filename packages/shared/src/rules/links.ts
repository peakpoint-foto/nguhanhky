import { GENERATES, PAIRS, type Element } from "../content/index.ts";

export function generates(source: Element, target: Element): boolean {
  return GENERATES[source] === target;
}

export function weaponLine1Active(characterElement: Element, weaponElement: Element): boolean {
  return characterElement === weaponElement || generates(characterElement, weaponElement);
}

export function weaponLine2Active(
  heartMirrorFunctional: boolean,
  heartMirrorElement: Element,
  characterElement: Element,
): boolean {
  return heartMirrorFunctional && heartMirrorElement === characterElement;
}

export interface PairLineState {
  line1: boolean;
  line2: boolean;
}

export function pairLines(validMatchingSources: number): PairLineState {
  return {
    line1: validMatchingSources >= 1,
    line2: validMatchingSources >= 2,
  };
}

export type PairSlot =
  | "armor"
  | "amulet"
  | "helm"
  | "heart_mirror"
  | "boots"
  | "ring_top"
  | "bracer"
  | "pendant"
  | "belt"
  | "ring_bottom";

export function pairForSlot(slot: PairSlot) {
  return PAIRS.find((pair) => (pair.slots as readonly string[]).includes(slot));
}

export function isFunctional(input: { correctSlot: boolean; requiredLevelMet: boolean; durability: number }): boolean {
  return input.correctSlot && input.requiredLevelMet && input.durability > 0;
}

export function pairLinkActive(sourceElement: Element, targetElement: Element): boolean {
  return sourceElement === targetElement || generates(sourceElement, targetElement);
}

export function pAtLeastOneFire(draws = 2, pFirePerDraw = 0.2): number {
  return Math.round((1 - (1 - pFirePerDraw) ** draws) * 10000) / 10000;
}
