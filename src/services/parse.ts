/** Leitores tipados para validar respostas da API sem depender de bibliotecas de schema. */

export class ApiParseError extends Error {
  constructor(
    readonly path: string,
    expected: string,
  ) {
    super(`Resposta inesperada da API: "${path}" deveria ser ${expected}.`);
    this.name = 'ApiParseError';
  }
}

export type Obj = Record<string, unknown>;

export function obj(v: unknown, path: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new ApiParseError(path, 'um objeto');
  return v as Obj;
}

export function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) throw new ApiParseError(path, 'uma lista');
  return v;
}

export function str(o: Obj, key: string, path: string): string {
  const v = o[key];
  if (typeof v !== 'string') throw new ApiParseError(`${path}.${key}`, 'texto');
  return v;
}

export function optStr(o: Obj, key: string, path: string): string | null {
  const v = o[key];
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') throw new ApiParseError(`${path}.${key}`, 'texto');
  return v;
}

export function num(o: Obj, key: string, path: string): number {
  const v = o[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new ApiParseError(`${path}.${key}`, 'número');
  return v;
}

export function bool(o: Obj, key: string, path: string): boolean {
  const v = o[key];
  if (typeof v !== 'boolean') throw new ApiParseError(`${path}.${key}`, 'booleano');
  return v;
}
