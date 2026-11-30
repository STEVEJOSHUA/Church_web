import { ThemeProvider } from "next-themes";
import { ReactNode } from "react";

export function AppThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="church-theme">
      {children}
    </ThemeProvider>
  );
}
