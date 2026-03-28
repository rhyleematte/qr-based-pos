import { createBrowserClient } from '@supabase/ssr'

let supabaseInstance: any = null

const createRecursiveProxy = (): any => {
  const p: any = new Proxy(() => createRecursiveProxy(), {
    get: (target, prop) => {
      if (prop === 'then') return undefined;
      if (prop === Symbol.toPrimitive) return (hint: string) => '';
      if (prop === 'toString') return () => '';
      if (prop === Symbol.iterator) return [].values;
      return createRecursiveProxy();
    }
  });
  return p;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

export const supabase = new Proxy({} as any, {
  get: (target, prop) => {
    if (typeof window === 'undefined') {
      return createRecursiveProxy();
    }

    if (!supabaseInstance) {
      if (!supabaseUrl || !supabaseAnonKey) {
        console.warn('Supabase env vars are missing! Check Vercel settings.');
        return createRecursiveProxy();
      }
      supabaseInstance = createBrowserClient(supabaseUrl, supabaseAnonKey);
    }

    return (supabaseInstance as any)[prop];
  }
});
