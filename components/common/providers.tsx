"use client";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { useCalm } from "@/lib/hooks/prefs";

export function Providers({ children, nonce }: { children: ReactNode; nonce?: string }) {
  const calm = useCalm();
  useEffect(() => { document.documentElement.dataset.calm = String(calm); }, [calm]);
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem nonce={nonce} disableTransitionOnChange={false}>
      <MotionConfig reducedMotion={calm ? "always" : "user"} nonce={nonce}>
        {children}
        <Toaster position="bottom-center" />
      </MotionConfig>
    </ThemeProvider>
  );
}
