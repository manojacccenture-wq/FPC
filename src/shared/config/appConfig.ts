/**
 * Application Configuration for Farmer Producer Company (FPC) Management Platform
 * Centralized constants used across the application.
 */

import { API_BASE_URL, APP_ENV } from './env';

export const APP_CONFIG = {
  appName: 'TSF FPC Management',
  appVersion: 'v1.0',
  organization: 'Tata Steel Foundation',
  supportEmail: 'admin@tsf.org',
  tollFreeHelpline: '1800-419-0022',
  defaultRole: 'TSF Admin',
  apiBaseUrl: API_BASE_URL,
  environment: APP_ENV,
};

export const AUTH_ROLES = {
  TSF_ADMIN: 'TsfAdmin',
  FPC_ADMIN: 'FpcAdmin',
  FARMER: 'Farmer',
} as const;

export type AuthRole = (typeof AUTH_ROLES)[keyof typeof AUTH_ROLES];

export const ROLES = {
  TSF_ADMIN: 'TSF Admin',
  FPC_ADMIN: 'FPC Admin',
  FARMER: 'Farmer Member',
  COORDINATOR: 'Block Coordinator',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

