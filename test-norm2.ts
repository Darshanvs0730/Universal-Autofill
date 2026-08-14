export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
}
console.log(normalize('Yes'));
console.log(normalize('No'));
