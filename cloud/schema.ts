import {integer, sqliteTable, text, index} from "drizzle-orm/sqlite-core";

export const saves = sqliteTable("saves", {
  id: text("id").primaryKey(),
  salt: text("salt").notNull(),
  verifier: text("verifier").notNull(),
  payload: text("payload"),
  revision: integer("revision").notNull().default(0),
  modified: integer("modified").notNull()
});

export const limits = sqliteTable("limits", {
  bucket: text("bucket").primaryKey(),
  hits: integer("hits").notNull(),
  expires: integer("expires").notNull()
}, t => [index("limits_expiry").on(t.expires)]);
