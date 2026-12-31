'use client';
import { createBrowserClient } from '@supabase/ssr';

/* Reads and live updates in the browser. Row level security decides what comes back. */
export const db = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
