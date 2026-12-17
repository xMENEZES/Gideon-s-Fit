import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/types/database.types";
import { SESSION_COOKIE_OPTIONS } from "@/lib/supabase/cookie-options";

// Cliente Supabase para Server Components, Server Actions e Route Handlers.
// Em Server Components puros o `set` de cookies falha silenciosamente
// (Next não permite setar cookies durante a renderização) — nesse caso o
// refresh de sessão é feito pelo middleware.ts a cada request.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // chamado de um Server Component — ignorado, o middleware.ts cuida do refresh
          }
        },
      },
    }
  );
}
