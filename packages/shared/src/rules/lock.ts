export function resultLocked(components: readonly boolean[]): boolean {
  return components.some(Boolean);
}
