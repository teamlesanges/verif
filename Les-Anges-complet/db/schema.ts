import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

export const reports = sqliteTable('reports', {
  id: text('id').primaryKey(),
  player: text('player').notNull(),
  discord: text('discord').notNull(),
  created: integer('created').notNull(),
  report: text('report').notNull(),
  count: integer('count').notNull(),
  status: text('status').notNull().default('pending'),
  note: text('note').notNull().default(''),
  reviewed: integer('reviewed'),
}, t => [index('chronological').on(t.created)])
export const sessions = sqliteTable('manager_sessions', {
  id: text('id').primaryKey(),
  expires: integer('expires').notNull(),
})
export const limits = sqliteTable('limits', {
  key: text('key').primaryKey(),
  hits: integer('hits').notNull(),
  expires: integer('expires').notNull(),
})
