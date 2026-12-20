// Stands in for next/navigation in component tests, which run without Next.js.
export const useRouter = () => ({ refresh: () => {}, push: () => {}, replace: () => {} });
export const usePathname = () => "/";
