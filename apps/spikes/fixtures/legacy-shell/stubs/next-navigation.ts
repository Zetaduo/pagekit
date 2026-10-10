export function useRouter(): { push(href: string): void; back(): void } {
  return { push() {}, back() {} };
}
