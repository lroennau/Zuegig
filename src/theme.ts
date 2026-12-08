import { Platform } from 'react-native';

export const colors = {
  bg: '#F4F5F7',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  faint: '#94A3B8',
  border: '#E2E8F0',
  primary: '#0F766E',
  primaryPressed: '#115E59',
  primarySoft: '#E3F2F0',
  self: '#2563EB',
  /** Trains I follow ("Verfolgte Züge"). */
  watched: '#7C3AED',
  watchedSoft: '#F1EAFE',
  danger: '#DC2626',
  ok: '#16A34A',
  warn: '#D97706',
};

export const radius = { sm: 10, md: 14, lg: 22 };

export const shadow = Platform.select({
  web: { boxShadow: '0 2px 10px rgba(15, 23, 42, 0.12)' },
  default: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});

/** Monospaced digits so numbers don't jump while they change. */
export const tabular = { fontVariant: ['tabular-nums' as const] };
