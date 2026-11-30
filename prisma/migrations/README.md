# Prisma migration baseline

`20260925000000_baseline` represents the schema as it existed when migration
history was introduced. New databases can apply it normally with
`npm run db:migrate:deploy`.

For an existing database without migration history, first back it up and rehearse
the procedure on an isolated restored copy. Compare its actual schema to the
baseline SQL and each later migration; matching today's schema alone does not
establish which historical steps have already happened.

Only when the baseline's schema effects have been verified as present should an
authorized operator mark that baseline applied:

```sh
npx prisma migrate resolve --applied 20260925000000_baseline --schema prisma/schema.prisma
```

Review later migrations individually: apply genuinely pending changes and resolve
already-present changes only with schema evidence. Do not blindly rerun ALTERs or
mark the entire history applied to suppress errors. Finish with migration status
and a schema-drift comparison against `prisma/schema.prisma`.

Production/shared schema changes use `npm run db:migrate:deploy`; `db:push` is only
for disposable local prototyping. See [database operations](../../docs/operations/database.md)
for environment identity, backup compatibility, recovery, and deployment checks.
