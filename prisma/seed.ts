import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log("🌱 Starting Y3 Syllabus Tracker seed with authentication & assignments...")

  // Common hashed password for development demo users
  const hashedPassword = bcrypt.hashSync("Password123!", 10)

  // Clean existing data in reverse dependency order
  await prisma.auditLog.deleteMany()
  await prisma.completionApproval.deleteMany()
  await prisma.completionRequest.deleteMany()
  await prisma.remedialAction.deleteMany()
  await prisma.evaluationMark.deleteMany()
  await prisma.evaluation.deleteMany()
  await prisma.guidedPractice.deleteMany()
  await prisma.rememberingRecreating.deleteMany()
  await prisma.curriculumTransaction.deleteMany()
  await prisma.coordinatorAssignment.deleteMany()
  await prisma.teacherAssignment.deleteMany()
  await prisma.student.deleteMany()
  await prisma.topic.deleteMany()
  await prisma.chapter.deleteMany()
  await prisma.subject.deleteMany()
  await prisma.grade.deleteMany()
  await prisma.academicYear.deleteMany()
  await prisma.user.deleteMany()
  await prisma.school.deleteMany()

  // 1. School
  const school = await prisma.school.create({
    data: {
      name: "Y3 Demo School",
      code: "Y3-DEMO-001",
    },
  })

  // 2. Academic Year
  const academicYear = await prisma.academicYear.create({
    data: {
      name: "2026-2027",
      startDate: new Date("2026-06-01"),
      endDate: new Date("2027-04-30"),
      isCurrent: true,
      schoolId: school.id,
    },
  })

  // 3. Demo Staff Users
  const adminUser = await prisma.user.create({
    data: {
      name: "System Admin",
      email: "admin@y3demo.local",
      password: hashedPassword,
      role: "ADMIN",
      schoolId: school.id,
    },
  })

  await prisma.user.create({
    data: {
      name: "Dr. Robert Vance (Principal)",
      email: "principal@y3demo.local",
      password: hashedPassword,
      role: "PRINCIPAL",
      schoolId: school.id,
    },
  })

  const coordinatorUser = await prisma.user.create({
    data: {
      name: "Sarah Jenkins (Coordinator)",
      email: "coordinator@y3demo.local",
      password: hashedPassword,
      role: "COORDINATOR",
      schoolId: school.id,
    },
  })

  const teacherUser = await prisma.user.create({
    data: {
      name: "David Miller (Physics Teacher)",
      email: "teacher@y3demo.local",
      password: hashedPassword,
      role: "TEACHER",
      schoolId: school.id,
    },
  })

  // 4. Grades (Grade 10, Grade 11, Grade 12)
  await prisma.grade.create({
    data: { name: "Grade 10", level: 10, schoolId: school.id },
  })

  await prisma.grade.create({
    data: { name: "Grade 11", level: 11, schoolId: school.id },
  })

  const grade12 = await prisma.grade.create({
    data: { name: "Grade 12", level: 12, schoolId: school.id },
  })

  // 5. Subjects for Grade 12
  const physics12 = await prisma.subject.create({
    data: { name: "Physics", code: "PHY-12", gradeId: grade12.id },
  })

  await prisma.subject.create({
    data: { name: "Chemistry", code: "CHEM-12", gradeId: grade12.id },
  })

  await prisma.subject.create({
    data: { name: "Mathematics", code: "MATH-12", gradeId: grade12.id },
  })

  // 6. Role Assignments (Teacher assigned to Grade 12 Physics; Coordinator to Grade 12)
  await prisma.teacherAssignment.create({
    data: {
      teacherId: teacherUser.id,
      gradeId: grade12.id,
      subjectId: physics12.id,
      academicYearId: academicYear.id,
    },
  })

  await prisma.coordinatorAssignment.create({
    data: {
      coordinatorId: coordinatorUser.id,
      gradeId: grade12.id,
      academicYearId: academicYear.id,
    },
  })

  // 7. Chapters & Topics for Grade 12 Physics
  const ch1 = await prisma.chapter.create({
    data: {
      title: "Chapter 1: Electrostatics & Electric Fields",
      order: 1,
      subjectId: physics12.id,
    },
  })

  const topic1 = await prisma.topic.create({
    data: {
      title: "1.1 Coulomb's Law & Charge Quantization",
      code: "PHY12-1.1",
      order: 1,
      chapterId: ch1.id,
    },
  })

  const topic2 = await prisma.topic.create({
    data: {
      title: "1.2 Electric Field Lines & Dipoles",
      code: "PHY12-1.2",
      order: 2,
      chapterId: ch1.id,
    },
  })

  await prisma.topic.create({
    data: {
      title: "1.3 Gauss's Law & Flux",
      code: "PHY12-1.3",
      order: 3,
      chapterId: ch1.id,
    },
  })

  await prisma.topic.create({
    data: {
      title: "1.4 Electric Potential & Energy",
      code: "PHY12-1.4",
      order: 4,
      chapterId: ch1.id,
    },
  })

  await prisma.topic.create({
    data: {
      title: "1.5 Capacitance & Dielectrics",
      code: "PHY12-1.5",
      order: 5,
      chapterId: ch1.id,
    },
  })

  // 8. 20 Student Records under Grade 12
  const studentRecords = []
  for (let i = 1; i <= 20; i++) {
    const sUser = await prisma.user.create({
      data: {
        name: `Student ${i}`,
        email: `student${i}@y3demo.local`,
        password: hashedPassword,
        role: "STUDENT",
        schoolId: school.id,
      },
    })

    const student = await prisma.student.create({
      data: {
        userId: sUser.id,
        rollNumber: `STU-2026-${String(i).padStart(3, "0")}`,
        gradeId: grade12.id,
        academicYearId: academicYear.id,
        schoolId: school.id,
      },
    })

    studentRecords.push(student)
  }

  // 9. Five Learning Elements records for first 5 students on Topic 1
  for (let i = 0; i < 5; i++) {
    const st = studentRecords[i]

    await prisma.curriculumTransaction.create({
      data: {
        topicId: topic1.id,
        studentId: st.id,
        status: "TRANSACTED",
        transactedAt: new Date("2026-06-10"),
        notes: "Electrostatics fundamentals delivered.",
      },
    })

    await prisma.rememberingRecreating.create({
      data: {
        topicId: topic1.id,
        studentId: st.id,
        status: "COMPLETED",
        score: 92 + i,
        completedAt: new Date("2026-06-12"),
        notes: "Formula recall test passed.",
      },
    })

    await prisma.guidedPractice.create({
      data: {
        topicId: topic1.id,
        studentId: st.id,
        status: "COMPLETED",
        completedAt: new Date("2026-06-14"),
        feedback: "Solid understanding of Coulomb force vectors.",
      },
    })
  }

  // Evaluation & EvaluationMark
  const eval1 = await prisma.evaluation.create({
    data: {
      topicId: topic1.id,
      title: "Unit Test 1: Electrostatics",
      maxMarks: 100,
      date: new Date("2026-06-15"),
    },
  })

  for (let i = 0; i < 5; i++) {
    await prisma.evaluationMark.create({
      data: {
        evaluationId: eval1.id,
        studentId: studentRecords[i].id,
        marksObtained: 88 + i * 2,
        remarks: "Excellent performance.",
      },
    })
  }

  // Remedial Action
  await prisma.remedialAction.create({
    data: {
      topicId: topic1.id,
      studentId: studentRecords[4].id,
      actionPlan: "Extra problem set on 3-charge system equilibrium.",
      status: "RESOLVED",
      resolvedAt: new Date("2026-06-18"),
    },
  })

  // 10. Completion Request & Approval Workflow
  const req1 = await prisma.completionRequest.create({
    data: {
      topicId: topic1.id,
      teacherId: teacherUser.id,
      status: "APPROVED",
      notes: "Syllabus completed for 1.1 Coulomb's Law.",
    },
  })

  await prisma.completionApproval.create({
    data: {
      requestId: req1.id,
      coordinatorId: coordinatorUser.id,
      status: "APPROVED",
      remarks: "Verified completion and evaluation records.",
    },
  })

  await prisma.completionRequest.create({
    data: {
      topicId: topic2.id,
      teacherId: teacherUser.id,
      status: "PENDING",
      notes: "Requesting approval for 1.2 Electric Field Lines.",
    },
  })

  // Audit Log Entry
  await prisma.auditLog.create({
    data: {
      action: "SEED_DATABASE_AUTH",
      entity: "School",
      entityId: school.id,
      performedById: adminUser.id,
      schoolId: school.id,
      details: "Database seeded with hashed password demo accounts and Grade 12 assignments.",
    },
  })

  console.log("✅ Seed completed successfully with Auth.js demo users!")
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
