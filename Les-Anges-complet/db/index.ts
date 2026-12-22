import {env} from 'cloudflare:workers'
import {drizzle} from 'drizzle-orm/d1'
import * as schema from './schema'

export function getDb(){
  return drizzle(env.DB,{schema})
}

const tables = [
  `CREATE TABLE IF NOT EXISTS limits (
	key text PRIMARY KEY NOT NULL,
	hits integer NOT NULL,
	expires integer NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS reports (
	id text PRIMARY KEY NOT NULL,
	player text NOT NULL,
	discord text NOT NULL,
	created integer NOT NULL,
	report text NOT NULL,
	count integer NOT NULL,
	status text DEFAULT 'pending' NOT NULL,
	note text DEFAULT '' NOT NULL,
	reviewed integer
)`,
  `CREATE INDEX IF NOT EXISTS chronological ON reports (created)`,
  `CREATE TABLE IF NOT EXISTS manager_sessions (
	id text PRIMARY KEY NOT NULL,
	expires integer NOT NULL
)`
]
let initialized=false
export async function initialize(){
  if(initialized)return
  await env.DB.batch(tables.map(q=>env.DB.prepare(q)))
  initialized=true
}
