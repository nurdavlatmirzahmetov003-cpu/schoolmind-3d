import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core';
export const players=sqliteTable('players',{id:text('id').primaryKey(),email:text('email').notNull().unique(),name:text('name').notNull(),passwordHash:text('password_hash').notNull(),salt:text('salt').notNull(),progress:text('progress').notNull().default('{}'),createdAt:integer('created_at').notNull()});
export const sessions=sqliteTable('sessions',{token:text('token').primaryKey(),playerId:text('player_id').notNull().references(()=>players.id),expiresAt:integer('expires_at').notNull()});
export const authLimits=sqliteTable('auth_limits',{key:text('key').primaryKey(),attempts:integer('attempts').notNull(),window:integer('window').notNull()});
