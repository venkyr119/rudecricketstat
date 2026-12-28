import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const INITIAL_ROSTER = [
  "Venky",
  "Chaitu",
  "Vamsi",
  "Srinu",
  "Islam",
  "Prasad",
  "Ram Krishna",
  "Hari Srinadh",
  "Hari",
  "Leela",
  "Suresh",
  "Madhav",
  "Narendra",
  "Guru",
  "Mohansai",
  "Yalamanda",
  "Siddu",
  "Tirupu"
];

function slugId(name: string) {
  return `roster-${name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}`;
}

async function main() {
  let created = 0;
  let skipped = 0;

  for (const fullName of INITIAL_ROSTER) {
    const legacyId = slugId(fullName);
    const existing = await prisma.player.findFirst({
      where: {
        isGuest: false,
        OR: [
          { id: legacyId },
          { fullName: { equals: fullName, mode: "insensitive" } }
        ]
      }
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.player.create({
      data: {
        fullName,
        nickname: fullName,
        isGuest: false
      }
    });
    created += 1;
  }

  console.log(`Seed complete: ${created} created, ${skipped} already present (preserved live edits).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
