import { createHash } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  bills,
  parserAdoptions,
  parserConfigs,
  parserVersions,
  properties,
  propertyMembers,
  users,
  vendors,
} from "../src/db/schema";
import { REVIEWER_EMAIL, REVIEWER_ID } from "../src/server/reviewerAccount";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const client = postgres(databaseUrl, { max: 1, prepare: false });
const db = drizzle(client);
const controlId = "02ac1649-014c-45e4-ac18-f6ae08c23c39";

try {
  const result = await db.transaction(async (tx) => {
    const [reviewer] = await tx
      .insert(users)
      .values({
        id: REVIEWER_ID,
        email: REVIEWER_EMAIL,
        name: "Factura Reviewer",
        locale: "en",
      })
      .onConflictDoNothing({ target: users.id })
      .returning({ id: users.id });
    if (!reviewer) {
      const [existing] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, REVIEWER_ID), eq(users.email, REVIEWER_EMAIL)));
      if (!existing)
        throw new Error("The reserved reviewer ID is already in use.");
      return "Reviewer already provisioned.";
    }

    await tx.insert(users).values({
      id: controlId,
      email: "factura-chatgpt-review-control@example.invalid",
      name: "Factura Review Fixtures",
      locale: "en",
    });

    const reviewerParser = await tx
      .select({ configId: parserConfigs.id, versionId: parserVersions.id })
      .from(parserConfigs)
      .innerJoin(parserVersions, eq(parserVersions.configId, parserConfigs.id))
      .where(
        and(
          isNull(parserConfigs.ownerId),
          eq(parserConfigs.tier, "official"),
          eq(parserConfigs.slug, "edesur"),
        ),
      )
      .orderBy(desc(parserVersions.version))
      .limit(1);
    if (!reviewerParser[0])
      throw new Error("Publish the official Edesur parser before seeding.");
    await tx
      .insert(parserAdoptions)
      .values({ userId: REVIEWER_ID, ...reviewerParser[0] });

    const [apartment, studio, control] = await tx
      .insert(properties)
      .values(
        ["Demo Apartment", "Demo Studio", "Private Control"].map(
          (nickname) => ({ userId: controlId, nickname }),
        ),
      )
      .returning({ id: properties.id });
    await tx
      .insert(propertyMembers)
      .values([
        ...[apartment, studio, control].map(({ id }) => ({
          propertyId: id,
          userId: controlId,
          role: "owner" as const,
        })),
        ...[apartment, studio].map(({ id }) => ({
          propertyId: id,
          userId: REVIEWER_ID,
          role: "member" as const,
        })),
      ]);

    const internet = { slug: "demo-internet", displayName: "Demo Internet" };
    const [electricity, apartmentInternet, studioInternet, controlInternet] =
      await tx
        .insert(vendors)
        .values([
          { propertyId: apartment.id, slug: "edesur", displayName: "Edesur" },
          ...[apartment, studio, control].map(({ id }) => ({
            propertyId: id,
            ...internet,
          })),
        ])
        .returning({ id: vendors.id, propertyId: vendors.propertyId });
    const ledger = [
      {
        vendor: electricity,
        period: "2025-10-01",
        dueDate: "2025-11-08",
        amount: "12000",
        consumption: 100,
      },
      {
        vendor: electricity,
        period: "2026-09-01",
        dueDate: "2026-10-08",
        amount: "15000",
        consumption: 120,
      },
      {
        vendor: electricity,
        period: "2026-10-01",
        dueDate: "2026-11-08",
        amount: "18000",
        consumption: 150,
      },
      {
        vendor: apartmentInternet,
        period: "2026-10-01",
        dueDate: "2026-10-20",
        amount: "8000",
      },
      {
        vendor: studioInternet,
        period: "2026-10-01",
        dueDate: "2026-10-21",
        amount: "9000",
      },
      {
        vendor: controlInternet,
        period: "2026-10-01",
        dueDate: "2026-10-22",
        amount: "1000",
      },
    ];
    await tx.insert(bills).values(
      ledger.map(({ vendor, period, dueDate, amount, consumption }) => {
        const rawText = `Synthetic review bill ${vendor.id} ${period}`;
        return {
          createdBy: controlId,
          propertyId: vendor.propertyId,
          vendorId: vendor.id,
          period,
          dueDate,
          totalAmount: amount,
          status: "parsed" as const,
          rawText,
          textHash: createHash("sha256").update(rawText).digest("hex"),
          ...(consumption !== undefined
            ? {
                parserKey: "edesur",
                extra: {
                  fields: { consumption: { value: consumption, unit: "kWh" } },
                },
              }
            : {}),
        };
      }),
    );

    return "Provisioned the reviewer, two visible properties, and one isolated control property.";
  });
  console.log(result);
} finally {
  await client.end();
}
