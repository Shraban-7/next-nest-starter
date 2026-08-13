export type FileMap = Record<string, string>;

export function mergeFiles(...maps: FileMap[]): FileMap {
  return Object.assign({}, ...maps);
}
