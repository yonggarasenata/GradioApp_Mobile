import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

export type TabDef = {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
};

export const tabs: TabDef[] = [
  { name: "index", title: "Home", sf: { default: "house", selected: "house.fill" }, md: "home", web: "home" },
  { name: "courses", title: "Courses", sf: { default: "books.vertical", selected: "books.vertical.fill" }, md: "menu_book", web: "menu_book" },
  { name: "progress", title: "Progress", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart", web: "bar_chart" },
  { name: "profile", title: "Profile", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

export const accent = palette.light.primary;
export const accentDark = palette.dark.primary;
export const accentTint = palette.light.secondary;
