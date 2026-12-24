export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  accent: string;
  accentSoft: string;
  danger: string;
  heart: string;
  tabBarBackground: string;
  tabBarBorder: string;
  overlayBg: string;
  overlayText: string;
  overlayTextSecondary: string;
  warningBg: string;
  warningText: string;
  modalBackdrop: string;
  isDark: boolean;
}

export const darkColors: ThemeColors = {
  background: '#0A0A0A',
  surface: '#141416',
  surfaceElevated: '#1C1C20',
  textPrimary: '#F5F5F7',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  border: '#26262B',
  accent: '#6C5CE7',
  accentSoft: 'rgba(108, 92, 231, 0.16)',
  danger: '#EF4444',
  heart: '#FF4757',
  tabBarBackground: '#0A0A0A',
  tabBarBorder: '#1E1E24',
  overlayBg: '#000000',
  overlayText: '#FFFFFF',
  overlayTextSecondary: 'rgba(255, 255, 255, 0.78)',
  warningBg: 'rgba(245, 158, 11, 0.16)',
  warningText: '#FCD34D',
  modalBackdrop: 'rgba(0, 0, 0, 0.65)',
  isDark: true,
};

export const lightColors: ThemeColors = {
  background: '#FAFAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F2F2F5',
  textPrimary: '#111114',
  textSecondary: '#52525B',
  textMuted: '#71717A',
  border: '#E4E4E7',
  accent: '#6C5CE7',
  accentSoft: 'rgba(108, 92, 231, 0.12)',
  danger: '#DC2626',
  heart: '#E11D48',
  tabBarBackground: '#FFFFFF',
  tabBarBorder: '#E4E4E7',
  overlayBg: '#000000',
  overlayText: '#FFFFFF',
  overlayTextSecondary: 'rgba(255, 255, 255, 0.82)',
  warningBg: 'rgba(217, 119, 6, 0.12)',
  warningText: '#B45309',
  modalBackdrop: 'rgba(0, 0, 0, 0.5)',
  isDark: false,
};

export function getThemeColors(darkMode: boolean): ThemeColors {
  return darkMode ? darkColors : lightColors;
}
