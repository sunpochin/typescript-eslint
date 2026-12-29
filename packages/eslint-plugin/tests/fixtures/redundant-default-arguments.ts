export enum Direction {
  Down = 'DOWN',
  Up = 'UP',
}

export function exportedFn(value = 0): number {
  return value;
}

export const exportedArrow = ({
  limit = 20,
}: { limit?: number } = {}): number => limit;

export class ExportedClass {
  constructor(public readonly size = 10) {}
}

export const ExportedClassExpr = class {
  constructor(public readonly count = 1) {}
};

export function ExportedComponent({
  disabled = false,
}: {
  disabled?: boolean;
}): null {
  return disabled ? null : null;
}

export default (label = 'default'): string => label;
