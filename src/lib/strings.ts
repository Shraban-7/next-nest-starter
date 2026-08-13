export function kebab(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase();
}

export function pascal(value: string): string {
  return kebab(value)
    .split("-")
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join("");
}

export function camel(value: string): string {
  const name = pascal(value);
  return name[0]!.toLowerCase() + name.slice(1);
}

export function snake(value: string): string {
  return kebab(value).replace(/-/g, "_");
}

export function plural(value: string): string {
  if (value.endsWith("s")) return value;
  if (value.endsWith("y") && !/[aeiou]y$/i.test(value)) {
    return `${value.slice(0, -1)}ies`;
  }
  return `${value}s`;
}

export function title(value: string): string {
  return kebab(value)
    .split("-")
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join(" ");
}
