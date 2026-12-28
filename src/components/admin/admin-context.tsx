"use client";

import { createContext, useContext } from "react";

export interface AdminPreferences {
  compact: boolean;
  density: "compact" | "comfortable";
  accent: "forest" | "olive" | "petrol";
}
export const defaultAdminPreferences: AdminPreferences = { compact: false, density: "compact", accent: "forest" };
export const AdminContext = createContext<{
  preferences: AdminPreferences;
  updatePreferences: (value: Partial<AdminPreferences>) => void;
  openMenu: () => void;
  openSearch: () => void;
} | null>(null);

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) throw new Error("Falta el espacio de administración.");
  return context;
}
