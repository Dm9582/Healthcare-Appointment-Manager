import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { logger } from './logger';

let prisma: PrismaClient;

export function getPrisma(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient({
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return prisma;
}

// Mock DB for local dev without Postgres — in-memory JS maps that mimic Prisma API subset
type MockStore = {
  users: any[];
  doctorProfiles: any[];
  doctorLeaves: any[];
  appointments: any[];
  symptomForms: any[];
  visitNotes: any[];
  medicationReminders: any[];
  notificationLogs: any[];
  calendarEvents: any[];
  auditLogs: any[];
  reviews: any[];
  waitingList: any[];
};

const mockStore: MockStore = {
  users: [],
  doctorProfiles: [],
  doctorLeaves: [],
  appointments: [],
  symptomForms: [],
  visitNotes: [],
  medicationReminders: [],
  notificationLogs: [],
  calendarEvents: [],
  auditLogs: [],
  reviews: [],
  waitingList: [],
};

export function isMockMode(): boolean {
  // Use mock if USE_MOCK_DB true OR DATABASE_URL empty/invalid
  if (env.USE_MOCK_DB) return true;
  if (!env.DATABASE_URL || env.DATABASE_URL.includes('user:password@localhost')) {
    // Try to detect if postgres is reachable — fallback to mock
    return true;
  }
  return false;
}

export function getMockStore(): MockStore {
  return mockStore;
}

// Helper to test DB connectivity
export async function testDbConnection(): Promise<boolean> {
  if (isMockMode()) return false;
  try {
    const p = getPrisma();
    await p.$queryRaw`SELECT 1`;
    logger.info('Postgres connected');
    return true;
  } catch (e) {
    logger.warn({ err: e }, 'Postgres connection failed, falling back to mock mode');
    return false;
  }
}
