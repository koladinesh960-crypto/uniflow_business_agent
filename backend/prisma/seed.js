/**
 * ============================================
 * Database Seed Script
 * ============================================
 * Populates the database with realistic demo data.
 * Run: npm run seed (from backend directory)
 */

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

require('dotenv').config({ path: require('node:path').resolve(__dirname, '../../.env') });
const { scoreLeadMultiParam } = require('../services/leadScorer');
const { encryptField } = require('../middleware/encryption');
const db = new PrismaClient();

async function seed(prisma) {
  // Seed only a fresh demo. Never erase existing records or insert duplicates.
  const models = ['user', 'lead', 'candidate', 'project', 'task', 'invoice', 'auditLog', 'emailDraft'];
  for (const model of models) {
    if (await prisma[model].findFirst({ select: { id: true } })) {
      console.log('Database already contains records. Skipping sample data.');
      return;
    }
  }
  console.log('🌱 Seeding UniFlow database...\n');

  // ─── Users ─────────────────────────────────────────────
  console.log('👥 Creating users...');
  const hashedAdmin = await bcrypt.hash('admin123', 12);
  const hashedManager = await bcrypt.hash('manager123', 12);
  const hashedEmployee = await bcrypt.hash('employee123', 12);

  const users = await Promise.all([
    prisma.user.upsert({ where: { email: 'admin@uniflow.com' }, update: {}, create: { email: 'admin@uniflow.com', password: hashedAdmin, name: 'Priya Sharma', role: 'ADMIN', department: 'Operations' } }),
    prisma.user.upsert({ where: { email: 'manager1@uniflow.com' }, update: {}, create: { email: 'manager1@uniflow.com', password: hashedManager, name: 'Rajesh Kumar', role: 'MANAGER', department: 'Sales' } }),
    prisma.user.upsert({ where: { email: 'manager2@uniflow.com' }, update: {}, create: { email: 'manager2@uniflow.com', password: hashedManager, name: 'Anita Desai', role: 'MANAGER', department: 'HR' } }),
    prisma.user.upsert({ where: { email: 'emp1@uniflow.com' }, update: {}, create: { email: 'emp1@uniflow.com', password: hashedEmployee, name: 'Vikram Patel', role: 'EMPLOYEE', department: 'Engineering' } }),
    prisma.user.upsert({ where: { email: 'emp2@uniflow.com' }, update: {}, create: { email: 'emp2@uniflow.com', password: hashedEmployee, name: 'Sneha Reddy', role: 'EMPLOYEE', department: 'Engineering' } }),
    prisma.user.upsert({ where: { email: 'emp3@uniflow.com' }, update: {}, create: { email: 'emp3@uniflow.com', password: hashedEmployee, name: 'Arjun Nair', role: 'EMPLOYEE', department: 'Marketing' } })
  ]);
  console.log(`  ✅ ${users.length} users created`);

  // ─── Leads ─────────────────────────────────────────────
  console.log('📊 Creating leads...');
  const leadsData = [
    { name: 'Amit Mehta', company: 'Infosys Ltd', email: 'amit.mehta@infosys.com', phone: '9876543210', source: 'REFERRAL', status: 'QUALIFIED', budget: 2500000, timeline: '< 1 month', engagement: 9, notes: 'Interested in cloud migration services', assignedToId: users[1].id },
    { name: 'Sara Johnson', company: 'GlobalTech Inc', email: 'sara.j@globaltech.com', phone: '9123456789', source: 'LINKEDIN', status: 'PROPOSAL', budget: 1800000, timeline: 'Q2 2026', engagement: 8, notes: 'CTO wants a demo next week', assignedToId: users[1].id },
    { name: 'Rohan Gupta', company: 'TCS Digital', email: 'rohan.g@tcs.com', phone: '9988776655', source: 'CONFERENCE', status: 'NEGOTIATION', budget: 5000000, timeline: 'Immediate', engagement: 10, notes: 'Enterprise deal, needs custom integration', assignedToId: users[1].id },
    { name: 'Priti Singhania', company: 'Wipro Solutions', email: 'priti.s@wipro.com', phone: '9876501234', source: 'WEBSITE', status: 'CONTACTED', budget: 750000, timeline: '3 months', engagement: 6, notes: 'Initial contact via website form' },
    { name: 'David Chen', company: 'Accenture Asia', email: 'david.c@accenture.com', phone: '9876512345', source: 'REFERRAL', status: 'QUALIFIED', budget: 1200000, timeline: 'Q3 2026', engagement: 7, notes: 'Referred by Rohan Gupta' },
    { name: 'Kavitha Raman', company: 'HCL Technologies', email: 'kavitha.r@hcl.com', phone: '9765432100', source: 'LINKEDIN', status: 'NEW', budget: 300000, timeline: '6 months', engagement: 3, notes: 'Connected on LinkedIn, initial interest' },
    { name: 'Michael Brown', company: 'Cognizant', email: 'michael.b@cognizant.com', phone: '9654321098', source: 'COLD_CALL', status: 'CONTACTED', budget: 150000, timeline: '1 year', engagement: 2, notes: 'Left voicemail, awaiting callback' },
    { name: 'Neha Agarwal', company: 'Tech Mahindra', email: 'neha.a@techmahindra.com', phone: '9543210987', source: 'CONFERENCE', status: 'WON', budget: 3500000, timeline: 'Immediate', engagement: 10, notes: 'Contract signed! Starting next week' },
    { name: 'Ravi Krishnan', company: 'Mindtree Ltd', email: 'ravi.k@mindtree.com', phone: '9432109876', source: 'WEBSITE', status: 'NEW', budget: 500000, timeline: '3 months', engagement: 4, notes: 'Filled inquiry form for data analytics' },
    { name: 'Sunita Joshi', company: 'Persistent Systems', email: 'sunita.j@persistent.com', phone: '9321098765', source: 'REFERRAL', status: 'QUALIFIED', budget: 900000, timeline: 'Q1 2026', engagement: 7, notes: 'Strong referral from existing client' },
    { name: 'James Wilson', company: 'Deloitte Digital', email: 'james.w@deloitte.com', phone: '9210987654', source: 'LINKEDIN', status: 'PROPOSAL', budget: 2000000, timeline: '< 1 month', engagement: 8, notes: 'VP of Engineering wants proposal ASAP' },
    { name: 'Anjali Nair', company: 'Freshworks', email: 'anjali.n@freshworks.com', phone: '9109876543', source: 'CONFERENCE', status: 'CONTACTED', budget: 600000, timeline: '3 months', engagement: 5, notes: 'Met at SaaSBooMi conference' },
    { name: 'Deepak Sharma', company: 'Zoho Corporation', email: 'deepak.s@zoho.com', phone: '9012345678', source: 'OTHER', status: 'NEW', budget: 100000, timeline: '1 year', engagement: 2, notes: 'Exploratory discussion' },
    { name: 'Maria Garcia', company: 'Capgemini India', email: 'maria.g@capgemini.com', phone: '8901234567', source: 'REFERRAL', status: 'NEGOTIATION', budget: 1500000, timeline: 'Immediate', engagement: 9, notes: 'Final pricing negotiation underway' },
    { name: 'Vikash Tiwari', company: 'Reliance Jio', email: 'vikash.t@jio.com', phone: '8765432109', source: 'COLD_CALL', status: 'LOST', budget: 200000, timeline: 'Not interested', engagement: 1, notes: 'Budget constraints, maybe next FY' },
    { name: 'Pooja Bansal', company: 'Flipkart', email: 'pooja.b@flipkart.com', phone: '8654321098', source: 'WEBSITE', status: 'QUALIFIED', budget: 1100000, timeline: 'Q2 2026', engagement: 7, notes: 'E-commerce platform optimization project' },
    { name: 'Arjun Menon', company: 'PhonePe', email: 'arjun.m@phonepe.com', phone: '8543210987', source: 'LINKEDIN', status: 'NEW', budget: 450000, timeline: '6 months', engagement: 4, notes: 'Fintech compliance requirements' },
    { name: 'Lakshmi Iyer', company: 'Razorpay', email: 'lakshmi.i@razorpay.com', phone: '8432109876', source: 'REFERRAL', status: 'PROPOSAL', budget: 1600000, timeline: '< 1 month', engagement: 8, notes: 'Payment gateway integration project' },
    { name: 'Karthik Raja', company: 'Swiggy', email: 'karthik.r@swiggy.com', phone: '8321098765', source: 'CONFERENCE', status: 'CONTACTED', budget: 700000, timeline: '3 months', engagement: 5, notes: 'Logistics optimization AI solution' },
    { name: 'Nisha Kapoor', company: 'Byju\'s', email: 'nisha.k@byjus.com', phone: '8210987654', source: 'WEBSITE', status: 'NEW', budget: 350000, timeline: '6 months', engagement: 3, notes: 'EdTech platform analytics dashboard' }
  ];

  for (const lead of leadsData) {
    await prisma.lead.create({ data: {
      ...lead, score: scoreLeadMultiParam(lead).totalScore, phone: encryptField(lead.phone)
    } });
  }
  console.log(`  ✅ ${leadsData.length} leads created`);

  // ─── Candidates ────────────────────────────────────────
  console.log('📝 Creating candidates...');
  const candidatesData = [
    { name: 'Aarav Sharma', email: 'aarav.sharma@gmail.com', phone: '9876543001', skills: JSON.stringify(['React', 'Node.js', 'TypeScript', 'MongoDB', 'Git', 'REST']), experience: 3, education: 'B.Tech Computer Science - IIT Delhi', score: 78, status: 'SHORTLISTED', jobRole: 'React Developer' },
    { name: 'Diya Patel', email: 'diya.patel@outlook.com', phone: '9876543002', skills: JSON.stringify(['React', 'Python', 'AWS', 'PostgreSQL', 'Docker', 'Kubernetes', 'CI/CD']), experience: 5, education: 'M.Tech Software Engineering - NIT Trichy', score: 89, status: 'SHORTLISTED', jobRole: 'Full Stack Developer' },
    { name: 'Rahul Verma', email: 'rahul.v@gmail.com', phone: '9876543003', skills: JSON.stringify(['JavaScript', 'HTML', 'CSS', 'React']), experience: 1, education: 'B.Tech IT - VIT Vellore', score: 45, status: 'SCREENING', jobRole: 'React Developer' },
    { name: 'Meera Krishnan', email: 'meera.k@yahoo.com', phone: '9876543004', skills: JSON.stringify(['Java', 'Spring', 'MySQL', 'Microservices', 'AWS', 'Git']), experience: 4, education: 'B.E. Computer Science - BITS Pilani', score: 72, status: 'INTERVIEW', jobRole: 'Backend Developer' },
    { name: 'Siddharth Jain', email: 'sid.jain@gmail.com', phone: '9876543005', skills: JSON.stringify(['Python', 'Django', 'Flask', 'PostgreSQL', 'Redis', 'Docker', 'Machine Learning']), experience: 6, education: 'M.Tech AI - IIIT Hyderabad', score: 91, status: 'OFFERED', jobRole: 'Senior Python Developer' },
    { name: 'Ananya Gupta', email: 'ananya.g@hotmail.com', phone: '9876543006', skills: JSON.stringify(['React', 'Vue', 'TypeScript', 'Node.js', 'GraphQL', 'MongoDB']), experience: 3, education: 'B.Tech CSE - DTU', score: 75, status: 'NEW', jobRole: 'Frontend Developer' },
    { name: 'Kiran Reddy', email: 'kiran.r@gmail.com', phone: '9876543007', skills: JSON.stringify(['Angular', 'Java', 'Spring Boot', 'Oracle', 'Jenkins']), experience: 7, education: 'MCA - Osmania University', score: 68, status: 'SCREENING', jobRole: 'Full Stack Developer' },
    { name: 'Tanvi Shah', email: 'tanvi.s@gmail.com', phone: '9876543008', skills: JSON.stringify(['React', 'Next.js', 'TypeScript', 'Tailwind', 'Node.js', 'PostgreSQL', 'Prisma', 'AWS']), experience: 4, education: 'B.Tech CSE - NSIT Delhi', score: 85, status: 'SHORTLISTED', jobRole: 'React Developer' }
  ];

  for (const c of candidatesData) {
    await prisma.candidate.create({ data: c });
  }
  console.log(`  ✅ ${candidatesData.length} candidates created`);

  // ─── Projects ──────────────────────────────────────────
  console.log('📋 Creating projects and tasks...');

  const p1 = await prisma.project.create({ data: { name: 'E-Commerce Platform Redesign', description: 'Complete UI/UX overhaul of the e-commerce platform with modern design and improved performance.', status: 'ACTIVE', startDate: new Date('2026-03-01'), endDate: new Date('2026-08-31'), budget: 2500000, spent: 1500000, managerId: users[1].id, health: 'GREEN' } });
  await Promise.all([
    prisma.task.create({ data: { title: 'Design system creation', status: 'DONE', priority: 'HIGH', dueDate: new Date('2026-04-15'), assigneeId: users[4].id, projectId: p1.id } }),
    prisma.task.create({ data: { title: 'Frontend component library', status: 'DONE', priority: 'HIGH', dueDate: new Date('2026-05-15'), assigneeId: users[4].id, projectId: p1.id } }),
    prisma.task.create({ data: { title: 'Product listing page', status: 'IN_PROGRESS', priority: 'MEDIUM', dueDate: new Date('2026-07-01'), assigneeId: users[3].id, projectId: p1.id } }),
    prisma.task.create({ data: { title: 'Checkout flow redesign', status: 'TODO', priority: 'HIGH', dueDate: new Date('2026-07-31'), assigneeId: users[4].id, projectId: p1.id } }),
    prisma.task.create({ data: { title: 'Performance optimization', status: 'TODO', priority: 'MEDIUM', dueDate: new Date('2026-08-15'), projectId: p1.id } })
  ]);

  const p2 = await prisma.project.create({ data: { name: 'Mobile Banking App', description: 'Build a secure mobile banking application with real-time transactions and biometric auth.', status: 'ACTIVE', startDate: new Date('2026-02-01'), endDate: new Date('2026-07-15'), budget: 4000000, spent: 3200000, managerId: users[1].id, health: 'YELLOW' } });
  await Promise.all([
    prisma.task.create({ data: { title: 'API integration layer', status: 'DONE', priority: 'CRITICAL', dueDate: new Date('2026-04-01'), assigneeId: users[3].id, projectId: p2.id } }),
    prisma.task.create({ data: { title: 'Transaction module', status: 'IN_PROGRESS', priority: 'CRITICAL', dueDate: new Date('2026-06-01'), assigneeId: users[3].id, projectId: p2.id } }),
    prisma.task.create({ data: { title: 'Biometric authentication', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: new Date('2026-05-20'), assigneeId: users[4].id, projectId: p2.id } }),
    prisma.task.create({ data: { title: 'Push notifications', status: 'TODO', priority: 'MEDIUM', dueDate: new Date('2026-06-15'), projectId: p2.id } }),
    prisma.task.create({ data: { title: 'Security audit', status: 'TODO', priority: 'CRITICAL', dueDate: new Date('2026-07-01'), projectId: p2.id } }),
    prisma.task.create({ data: { title: 'App Store submission', status: 'TODO', priority: 'HIGH', dueDate: new Date('2026-07-10'), projectId: p2.id } })
  ]);

  const p3 = await prisma.project.create({ data: { name: 'CRM Integration Project', description: 'Integrate Salesforce CRM with internal ERP and data warehouse systems.', status: 'ACTIVE', startDate: new Date('2026-01-15'), endDate: new Date('2026-06-30'), budget: 1800000, spent: 2100000, managerId: users[2].id, health: 'RED' } });
  await Promise.all([
    prisma.task.create({ data: { title: 'Data mapping document', status: 'DONE', priority: 'HIGH', dueDate: new Date('2026-02-28'), assigneeId: users[3].id, projectId: p3.id } }),
    prisma.task.create({ data: { title: 'API connector development', status: 'DONE', priority: 'CRITICAL', dueDate: new Date('2026-04-15'), assigneeId: users[3].id, projectId: p3.id } }),
    prisma.task.create({ data: { title: 'Data migration scripts', status: 'IN_PROGRESS', priority: 'CRITICAL', dueDate: new Date('2026-05-15'), assigneeId: users[4].id, projectId: p3.id } }),
    prisma.task.create({ data: { title: 'UAT testing', status: 'TODO', priority: 'HIGH', dueDate: new Date('2026-06-01'), projectId: p3.id } }),
    prisma.task.create({ data: { title: 'Go-live preparation', status: 'TODO', priority: 'CRITICAL', dueDate: new Date('2026-06-20'), projectId: p3.id } })
  ]);

  const p4 = await prisma.project.create({ data: { name: 'Data Analytics Dashboard', description: 'Build a real-time analytics dashboard with interactive charts and drill-down capabilities.', status: 'PLANNING', startDate: new Date('2026-07-01'), endDate: new Date('2026-12-31'), budget: 1500000, spent: 0, managerId: users[1].id, health: 'GREEN' } });
  await Promise.all([
    prisma.task.create({ data: { title: 'Requirements gathering', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: new Date('2026-07-15'), assigneeId: users[5].id, projectId: p4.id } }),
    prisma.task.create({ data: { title: 'Architecture design', status: 'TODO', priority: 'HIGH', dueDate: new Date('2026-07-31'), projectId: p4.id } }),
    prisma.task.create({ data: { title: 'Data pipeline setup', status: 'TODO', priority: 'MEDIUM', dueDate: new Date('2026-08-31'), projectId: p4.id } })
  ]);

  const p5 = await prisma.project.create({ data: { name: 'Cloud Migration', description: 'Migrate legacy on-premise infrastructure to AWS cloud with zero downtime.', status: 'ON_HOLD', startDate: new Date('2026-04-01'), endDate: new Date('2026-09-30'), budget: 3000000, spent: 800000, managerId: users[2].id, health: 'YELLOW' } });
  await Promise.all([
    prisma.task.create({ data: { title: 'Infrastructure assessment', status: 'DONE', priority: 'HIGH', dueDate: new Date('2026-04-30'), assigneeId: users[3].id, projectId: p5.id } }),
    prisma.task.create({ data: { title: 'AWS architecture design', status: 'DONE', priority: 'HIGH', dueDate: new Date('2026-05-15'), assigneeId: users[3].id, projectId: p5.id } }),
    prisma.task.create({ data: { title: 'Database migration plan', status: 'IN_REVIEW', priority: 'CRITICAL', dueDate: new Date('2026-06-15'), assigneeId: users[4].id, projectId: p5.id } }),
    prisma.task.create({ data: { title: 'Application containerization', status: 'TODO', priority: 'HIGH', dueDate: new Date('2026-07-31'), projectId: p5.id } })
  ]);

  console.log('  ✅ 5 projects with tasks created');

  // ─── Invoices ──────────────────────────────────────────
  console.log('💰 Creating invoices...');
  const invoicesData = [
    { invoiceNumber: 'INV-2026-001', clientName: 'Infosys Ltd', clientEmail: 'accounts@infosys.com', amount: 2500000, paidAmount: 2500000, dueDate: new Date('2026-03-15'), status: 'PAID' },
    { invoiceNumber: 'INV-2026-002', clientName: 'TCS Digital', clientEmail: 'finance@tcs.com', amount: 1800000, paidAmount: 1800000, dueDate: new Date('2026-04-01'), status: 'PAID' },
    { invoiceNumber: 'INV-2026-003', clientName: 'Wipro Solutions', clientEmail: 'payments@wipro.com', amount: 950000, paidAmount: 950000, dueDate: new Date('2026-04-15'), status: 'PAID' },
    { invoiceNumber: 'INV-2026-004', clientName: 'Tech Mahindra', clientEmail: 'accounts@techmahindra.com', amount: 1500000, paidAmount: 1500000, dueDate: new Date('2026-05-01'), status: 'PAID' },
    { invoiceNumber: 'INV-2026-005', clientName: 'HCL Technologies', clientEmail: 'ap@hcl.com', amount: 750000, paidAmount: 0, dueDate: new Date('2026-05-15'), status: 'OVERDUE', reminderCount: 3 },
    { invoiceNumber: 'INV-2026-006', clientName: 'Capgemini India', clientEmail: 'finance@capgemini.com', amount: 1200000, paidAmount: 0, dueDate: new Date('2026-05-20'), status: 'OVERDUE', reminderCount: 2 },
    { invoiceNumber: 'INV-2026-007', clientName: 'Deloitte Digital', clientEmail: 'payments@deloitte.com', amount: 2000000, paidAmount: 0, dueDate: new Date('2026-05-31'), status: 'OVERDUE', reminderCount: 1 },
    { invoiceNumber: 'INV-2026-008', clientName: 'Cognizant', clientEmail: 'ap@cognizant.com', amount: 650000, paidAmount: 0, dueDate: new Date('2026-06-01'), status: 'OVERDUE', reminderCount: 0 },
    { invoiceNumber: 'INV-2026-009', clientName: 'Flipkart', clientEmail: 'vendor.payments@flipkart.com', amount: 1100000, paidAmount: 0, dueDate: new Date('2026-07-15'), status: 'SENT' },
    { invoiceNumber: 'INV-2026-010', clientName: 'Razorpay', clientEmail: 'finance@razorpay.com', amount: 800000, paidAmount: 0, dueDate: new Date('2026-07-31'), status: 'SENT' },
    { invoiceNumber: 'INV-2026-011', clientName: 'PhonePe', clientEmail: 'accounts@phonepe.com', amount: 550000, paidAmount: 0, dueDate: new Date('2026-08-15'), status: 'SENT' },
    { invoiceNumber: 'INV-2026-012', clientName: 'Swiggy', clientEmail: 'finance@swiggy.com', amount: 450000, paidAmount: 0, dueDate: new Date('2026-08-31'), status: 'DRAFT' }
  ];

  for (const inv of invoicesData) {
    await prisma.invoice.create({ data: inv });
  }
  console.log(`  ✅ ${invoicesData.length} invoices created`);

  // ─── Audit Logs ────────────────────────────────────────
  console.log('📜 Creating sample audit logs...');
  const auditData = [
    { userId: users[0].id, userRole: 'ADMIN', action: 'SYSTEM_INITIALIZED', module: 'SYSTEM', details: '{"message":"UniFlow system initialized"}', aiGenerated: false },
    { userId: users[1].id, userRole: 'MANAGER', action: 'LEAD_SCORED', module: 'CRM', details: '{"leadName":"Rohan Gupta","score":91}', aiGenerated: true, explainability: 'Example of an earlier lead evaluation.' },
    { userId: users[2].id, userRole: 'MANAGER', action: 'RESUMES_SCREENED', module: 'HRMS', details: '{"jobRole":"React Developer","count":8}', aiGenerated: true, explainability: 'Screened 8 candidates for React Developer. Top: Diya Patel (89/100)' },
    { userId: users[0].id, userRole: 'ADMIN', action: 'PROJECT_HEALTH_ANALYZED', module: 'PMS', details: '{"project":"CRM Integration","health":"RED"}', aiGenerated: true, explainability: 'Budget overrun and timeline delay detected' }
  ];

  for (const log of auditData) {
    await prisma.auditLog.create({ data: log });
  }
  console.log(`  ✅ ${auditData.length} audit log entries created`);

  console.log('\n🎉 Seeding complete! UniFlow is ready.\n');
  console.log('Demo credentials:');
  console.log('  Admin:    admin@uniflow.com    / admin123');
  console.log('  Manager:  manager1@uniflow.com / manager123');
  console.log('  Employee: emp1@uniflow.com     / employee123');
}

db.$transaction(seed, { timeout: 60000 })
  .catch((e) => { console.error('Seeding failed:', e); process.exitCode = 1; })
  .finally(async () => { await db.$disconnect(); });
