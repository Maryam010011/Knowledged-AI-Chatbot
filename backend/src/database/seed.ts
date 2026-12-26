import * as dotenv from 'dotenv';
dotenv.config();
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import {
  Organization,
  User,
  InviteRequest,
  Document,
  DocumentChunk,
  Conversation,
  Message,
  AuditLog,
} from '../entities';

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set in environment');
  }

  const dataSource = new DataSource({
    type: 'postgres',
    url: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
    entities: [
      Organization,
      User,
      InviteRequest,
      Document,
      DocumentChunk,
      Conversation,
      Message,
      AuditLog,
    ],
  });

  await dataSource.initialize();
  console.log('Connected to PostgreSQL for seeding...');

  const orgRepo = dataSource.getRepository(Organization);
  const userRepo = dataSource.getRepository(User);
  const inviteRepo = dataSource.getRepository(InviteRequest);
  const docRepo = dataSource.getRepository(Document);
  const auditRepo = dataSource.getRepository(AuditLog);

  // 1. Seed Demo Academy
  let org = await orgRepo.findOne({ where: { inviteCode: 'mcc2026a' } });
  if (!org) {
    org = orgRepo.create({
      name: 'MCC Elite Cricket Academy',
      inviteCode: 'mcc2026a',
    });
    org = await orgRepo.save(org);
    console.log('Created demo academy:', org.name);
  }

  // 2. Seed Demo Coach (Admin)
  let coach = await userRepo.findOne({ where: { email: 'coach@academy.com' } });
  if (!coach) {
    const passwordHash = await bcrypt.hash('Coach123!', 10);
    coach = userRepo.create({
      email: 'coach@academy.com',
      passwordHash,
      fullName: 'Coach Gary Kirsten',
      role: 'admin',
      organizationId: org.id,
    });
    coach = await userRepo.save(coach);
    console.log('Created demo coach: coach@academy.com / Coach123!');
  }

  // 3. Seed Demo Player (Member)
  let player = await userRepo.findOne({
    where: { email: 'player@academy.com' },
  });
  if (!player) {
    const passwordHash = await bcrypt.hash('Player123!', 10);
    player = userRepo.create({
      email: 'player@academy.com',
      passwordHash,
      fullName: 'Babar Azam (Demo Player)',
      role: 'member',
      organizationId: org.id,
    });
    player = await userRepo.save(player);
    console.log('Created demo player: player@academy.com / Player123!');
  }

  // 4. Seed Accepted Invite Request for Demo Player
  const existingInvite = await inviteRepo.findOne({
    where: { email: 'player@academy.com', organizationId: org.id },
  });
  if (!existingInvite) {
    await inviteRepo.save(
      inviteRepo.create({
        organizationId: org.id,
        email: 'player@academy.com',
        fullName: 'Babar Azam (Demo Player)',
        status: 'accepted',
        reviewedAt: new Date(),
        reviewedBy: coach.id,
      }),
    );
  }

  // 5. Seed Sample Document Metadata
  let sampleDoc = await docRepo.findOne({
    where: { organizationId: org.id, title: 'Batting Stance & Biomechanics Guide' },
  });
  if (!sampleDoc) {
    sampleDoc = await docRepo.save(
      docRepo.create({
        organizationId: org.id,
        title: 'Batting Stance & Biomechanics Guide',
        storagePath: 'seeded/batting-stance.pdf',
        uploadedBy: coach.id,
        status: 'ready',
      }),
    );
  }

  // 6. Seed Initial Audit Log
  const existingAudit = await auditRepo.findOne({
    where: { organizationId: org.id, entityId: sampleDoc.id },
  });
  if (!existingAudit) {
    await auditRepo.save(
      auditRepo.create({
        actorId: coach.id,
        organizationId: org.id,
        action: 'CREATE',
        entityType: 'Document',
        entityId: sampleDoc.id,
        summary: `Seeded sample coaching document "${sampleDoc.title}"`,
      }),
    );
  }

  await dataSource.destroy();
  console.log('Seeding complete!');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
