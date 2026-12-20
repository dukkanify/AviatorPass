/**
 * Seed demo ATPL curriculum so course management UI is populated.
 */

import { generateId } from "@/lib/security/crypto";
import { isGenericLessonTitle, isGenericModuleTitle } from "@/lib/courses/display-title";
import { stableCourseId } from "@/lib/courses/public-course-path";
import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import { readAuthDb } from "@/services/auth/store";
import {
  ATPL_COMPLETE_PACKAGE_SUBJECTS,
  ATPL_PACKAGE_LMS_COURSE_CODES,
  atplPackageLmsCourseCode,
  atplPackageSubjectTitle,
} from "@/constants/atpl-complete-package";
import { ROLES } from "@/constants/roles";
import { readCoursesDb, writeCoursesDb } from "@/services/courses/store";
import { ensureCustomerJourneyCourses } from "@/services/journeys/customer-journey-catalog";
import type {
  Course,
  CourseCategory,
  CourseInstructorAssignment,
  CourseModule,
  Enrollment,
  Lesson,
  LessonResource,
} from "@/types/courses";

function nowIso() {
  return new Date().toISOString();
}

const PUBLIC_CATALOG_CODES = [
  "ATPL-010",
  "ATPL-031",
  "ATPL-050",
  "ATPL-061",
  "ATPL-062",
  "ATPL-070",
  "ATPL-081",
  "PPL-GS-01",
] as const;

const EXISTING_ATPL_LMS_CODES = new Set<string>(
  PUBLIC_CATALOG_CODES.filter((code) => code.startsWith("ATPL-")),
);

function officialPackageSubject(easaCode: string) {
  return ATPL_COMPLETE_PACKAGE_SUBJECTS.find((subject) => subject.code === easaCode);
}

/** ATPL Complete Package subjects that were missing from the original 7-course LMS seed. */
const MISSING_ATPL_PACKAGE_LMS = ATPL_COMPLETE_PACKAGE_SUBJECTS.filter(
  (subject) => !EXISTING_ATPL_LMS_CODES.has(atplPackageLmsCourseCode(subject.code)),
).map((subject) => ({
  title: subject.title,
  code: atplPackageLmsCourseCode(subject.code),
  easa: subject.code,
  short: subject.shortDescription,
  full: subject.shortDescription,
  ops: ["032", "033", "090"].includes(subject.code),
}));

const SYLLABUS_BY_CODE: Record<
  string,
  Array<{
    title: string;
    description: string;
    lessons: Array<{ title: string; description: string }>;
  }>
> = {
  "ATPL-010": [
    {
      title: "Regulatory foundations",
      description: "ICAO framework, licensing rules, and the structure of aviation law.",
      lessons: [
        {
          title: "ICAO annexes & international agreements",
          description: "How global standards shape national regulations.",
        },
        {
          title: "Licensing, ratings, and privileges",
          description: "What ATPL privileges require and how they are maintained.",
        },
      ],
    },
    {
      title: "Operations & aerodromes",
      description: "Rules of the air, aerodrome operations, and compliance in daily flying.",
      lessons: [
        {
          title: "Rules of the air",
          description: "Right of way, interception, and VFR/IFR obligations.",
        },
        {
          title: "Aerodrome operations & airspace",
          description: "Ground movement, ATC interfaces, and special procedures.",
        },
      ],
    },
  ],
  "ATPL-031": [
    {
      title: "Mass concepts",
      description: "Aircraft mass definitions, limits, and documentation.",
      lessons: [
        {
          title: "Mass definitions & structural limits",
          description: "Basic empty mass through take-off and landing limits.",
        },
        {
          title: "Load sheets & operational documents",
          description: "How mass data is captured and checked before departure.",
        },
      ],
    },
    {
      title: "Balance & CG",
      description: "Centre of gravity theory and practical loading scenarios.",
      lessons: [
        {
          title: "CG envelopes & stability",
          description: "Why CG position matters for control and performance.",
        },
        {
          title: "Practical multi-engine loading",
          description: "Worked examples for transport-category loading.",
        },
      ],
    },
  ],
  "ATPL-050": [
    {
      title: "Atmosphere & weather systems",
      description: "Pressure, fronts, and the weather that drives flight planning.",
      lessons: [
        {
          title: "Atmospheric structure & pressure systems",
          description: "Layers, ISA, and synoptic pressure patterns.",
        },
        {
          title: "Fronts, clouds, and precipitation",
          description: "Identifying systems that affect route and altitude choice.",
        },
      ],
    },
    {
      title: "Hazards & products",
      description: "Icing, thunderstorms, and interpreting aviation weather products.",
      lessons: [
        {
          title: "Icing, thunderstorms, and turbulence",
          description: "Recognising and avoiding hazardous weather.",
        },
        {
          title: "METARs, TAFs, and charts",
          description: "Reading operational weather products with confidence.",
        },
      ],
    },
  ],
  "ATPL-061": [
    {
      title: "Earth & charts",
      description: "Geometry of the Earth and aeronautical chart projections.",
      lessons: [
        {
          title: "Lat/long, great circles, and rhumb lines",
          description: "Core navigation geometry for ATPL candidates.",
        },
        {
          title: "Chart projections & scale",
          description: "Mercator, Lambert, and practical chart use.",
        },
      ],
    },
    {
      title: "Practical navigation",
      description: "Magnetic variation, directions, and in-flight navigation technique.",
      lessons: [
        {
          title: "Direction, variation, and deviation",
          description: "Converting between true, magnetic, and compass.",
        },
        {
          title: "Dead reckoning & position lines",
          description: "Building a navigation solution without GNSS.",
        },
      ],
    },
  ],
  "ATPL-062": [
    {
      title: "Ground-based aids",
      description: "VOR, DME, ILS, and classic radio navigation.",
      lessons: [
        {
          title: "VOR / DME fundamentals",
          description: "Radial tracking and distance measuring principles.",
        },
        {
          title: "ILS approach geometry",
          description: "Localiser, glide path, and approach design basics.",
        },
      ],
    },
    {
      title: "GNSS & modern procedures",
      description: "Satellite navigation and RNAV/RNP operations.",
      lessons: [
        {
          title: "GNSS principles & integrity",
          description: "How satellite systems support IFR navigation.",
        },
        {
          title: "RNAV / RNP procedures",
          description: "Flying modern instrument procedures with confidence.",
        },
      ],
    },
  ],
  "ATPL-070": [
    {
      title: "Normal operations",
      description: "Airline SOPs and specialised operational environments.",
      lessons: [
        {
          title: "SOP structure & crew coordination",
          description: "How procedures keep multi-crew operations safe.",
        },
        {
          title: "Special airports & RVSM",
          description: "Operating in constrained and high-altitude environments.",
        },
      ],
    },
    {
      title: "Abnormals & emergencies",
      description: "Non-normal checklists and decision making under pressure.",
      lessons: [
        {
          title: "Abnormal checklist discipline",
          description: "Priorities when systems degrade in flight.",
        },
        {
          title: "Emergency scenarios & diversion",
          description: "Building a safe plan when the flight cannot continue normally.",
        },
      ],
    },
  ],
  "ATPL-081": [
    {
      title: "Lift, drag, and performance",
      description: "Forces in flight and what they mean for jet performance.",
      lessons: [
        {
          title: "Lift and drag polar",
          description: "How wing design shapes climb, cruise, and approach.",
        },
        {
          title: "High-speed flight effects",
          description: "Compressibility, Mach effects, and buffet boundaries.",
        },
      ],
    },
    {
      title: "Stability & control",
      description: "Aircraft stability modes and control in transport jets.",
      lessons: [
        {
          title: "Static & dynamic stability",
          description: "Why the aircraft returns, or does not, after a disturbance.",
        },
        {
          title: "Control surfaces & handling qualities",
          description: "How pilots manage attitude and path in jet aircraft.",
        },
      ],
    },
  ],
  "ATPL-022": [
    {
      title: "Flight instruments",
      description: "Pitot-static, gyroscopic, and magnetic instruments used in flight.",
      lessons: [
        {
          title: "Pitot-static systems",
          description: "Airspeed, altimeter, and vertical speed.",
        },
        {
          title: "Gyroscopic and magnetic instruments",
          description: "Attitude, heading, and turn indications.",
        },
      ],
    },
    {
      title: "Automatic flight and warnings",
      description: "Automatic flight control and cockpit warning systems.",
      lessons: [
        {
          title: "Automatic flight control",
          description: "Autopilot, flight director, and autothrust.",
        },
        {
          title: "Warning and recording systems",
          description: "Stall warning, ground-proximity warning, and flight recorders.",
        },
      ],
    },
  ],
  "ATPL-021": [
    {
      title: "Airframe and aircraft systems",
      description: "Airframe, electrics, and hydraulics on a transport aeroplane.",
      lessons: [
        {
          title: "Airframe and flight controls",
          description: "Structure, control surfaces, and landing gear.",
        },
        {
          title: "Electrics and hydraulics",
          description: "Power generation, distribution, and hydraulic services.",
        },
      ],
    },
    {
      title: "Powerplant",
      description: "Gas turbine engines and their aircraft systems.",
      lessons: [
        {
          title: "Gas turbine basics",
          description: "Thrust, engine sections, and operating limits.",
        },
        {
          title: "Fuel and engine systems",
          description: "Fuel supply, ignition, and engine indications.",
        },
      ],
    },
  ],
  "ATPL-032": [
    {
      title: "Take-off and climb performance",
      description: "Field limits, climb segments, and obstacle clearance.",
      lessons: [
        {
          title: "Take-off performance",
          description: "Field length, speeds, and limiting factors.",
        },
        {
          title: "Climb performance",
          description: "Climb gradients and obstacle clearance.",
        },
      ],
    },
    {
      title: "Cruise and landing performance",
      description: "Cruise altitude choice and landing distance limits.",
      lessons: [
        {
          title: "Cruise performance",
          description: "Range, endurance, and altitude selection.",
        },
        {
          title: "Landing performance",
          description: "Landing distance, approach climb, and limiting weight.",
        },
      ],
    },
  ],
  "ATPL-033": [
    {
      title: "Fuel and route planning",
      description: "Fuel policy, route selection, and alternate planning.",
      lessons: [
        {
          title: "Fuel planning",
          description: "Trip fuel, contingency, alternate, and final reserve.",
        },
        {
          title: "Route and alternate selection",
          description: "Airways, weather, and suitable alternates.",
        },
      ],
    },
    {
      title: "Flight plan and monitoring",
      description: "ATC flight plans and in-flight progress checks.",
      lessons: [
        {
          title: "ATC flight plan",
          description: "The items filed before departure.",
        },
        {
          title: "In-flight monitoring",
          description: "Fuel checks, waypoint estimates, and diversion decisions.",
        },
      ],
    },
  ],
  "ATPL-040": [
    {
      title: "Physiology",
      description: "The body limits that affect a pilot in flight.",
      lessons: [
        {
          title: "Respiration and hypoxia",
          description: "Oxygen, cabin altitude, and hypoxia types.",
        },
        {
          title: "Vision, hearing, and spatial orientation",
          description: "Sensory limits and illusions in flight.",
        },
      ],
    },
    {
      title: "Psychology and crew coordination",
      description: "Decision making, CRM, and threat-and-error management.",
      lessons: [
        {
          title: "Human error and decision making",
          description: "Workload, stress, and how errors develop.",
        },
        {
          title: "Crew resource management",
          description: "Communication, leadership, and threat-and-error management.",
        },
      ],
    },
  ],
  "ATPL-090": [
    {
      title: "VFR communications",
      description: "VFR phraseology, clearances, and radio procedures.",
      lessons: [
        {
          title: "VFR phraseology",
          description: "Standard words and the structure of a radio call.",
        },
        {
          title: "VFR clearances and procedures",
          description: "Departure, circuit, and arrival calls.",
        },
      ],
    },
    {
      title: "IFR communications",
      description: "IFR phraseology, clearances, and lost-communication procedure.",
      lessons: [
        {
          title: "IFR clearances",
          description: "Reading back a clearance and the route elements.",
        },
        {
          title: "IFR procedures and failures",
          description: "Position reports and communication-failure actions.",
        },
      ],
    },
  ],
  "PPL-GS-01": [
    {
      title: "Flying fundamentals",
      description: "Principles of flight and basic meteorology for private pilots.",
      lessons: [
        {
          title: "Four forces & basic aerodynamics",
          description: "Lift, weight, thrust, and drag in simple terms.",
        },
        {
          title: "Weather basics for VFR",
          description: "Clouds, wind, and visibility that matter to PPL flying.",
        },
      ],
    },
    {
      title: "Human performance",
      description: "Physiology and decision making for safe private flying.",
      lessons: [
        {
          title: "Human factors & limitations",
          description: "Fatigue, vision, and spatial awareness.",
        },
        {
          title: "Aeronautical decision making",
          description: "Simple frameworks for go / no-go choices.",
        },
      ],
    },
  ],
};

function lessonOutlineIsPlaceholder(
  lesson: Pick<Lesson, "title" | "description" | "contentHtml">,
  course: Pick<Course, "title" | "shortDescription">,
) {
  const description = lesson.description.trim();
  return (
    isGenericLessonTitle(lesson.title) ||
    lesson.title.trim() === course.title.trim() ||
    /^lesson \d+ in module \d+$/i.test(description) ||
    description === course.shortDescription.trim() ||
    /understand key concepts|learning objectives for/i.test(lesson.contentHtml)
  );
}

function moduleOutlineIsPlaceholder(title: string) {
  return isGenericModuleTitle(title) || title.trim() === "First lecture";
}

function applyStoredSyllabus(db: ReturnType<typeof readCoursesDb>, ts: string) {
  for (const course of db.courses) {
    const syllabus = SYLLABUS_BY_CODE[course.code];
    if (!syllabus) continue;
    const modules = db.modules
      .filter((mod) => mod.courseId === course.id)
      .sort((a, b) => a.order - b.order);
    modules.forEach((mod, index) => {
      const def = syllabus[index];
      if (!def) return;
      if (moduleOutlineIsPlaceholder(mod.title)) {
        mod.title = def.title;
        mod.description = def.description;
        mod.updatedAt = ts;
      }
      const lessons = db.lessons
        .filter((lesson) => lesson.moduleId === mod.id)
        .sort((a, b) => a.order - b.order);
      lessons.forEach((lesson, lessonIndex) => {
        const lessonDef = def.lessons[lessonIndex];
        if (!lessonDef || !lessonOutlineIsPlaceholder(lesson, course)) return;
        lesson.title = lessonDef.title;
        lesson.description = lessonDef.description;
        lesson.contentHtml = `<p>${lessonDef.description}</p>`;
        lesson.updatedAt = ts;
      });
    });
  }
  db.resources = db.resources.filter((resource) => !/example\.com/i.test(resource.url));
}

function outlinesNeedRepair(db: ReturnType<typeof readCoursesDb>) {
  if (db.resources.some((resource) => /example\.com/i.test(resource.url))) return true;
  return db.courses.some((course) => {
    if (!SYLLABUS_BY_CODE[course.code]) return false;
    const modules = db.modules.filter((mod) => mod.courseId === course.id);
    if (modules.some((mod) => moduleOutlineIsPlaceholder(mod.title))) return true;
    return db.lessons
      .filter((lesson) => lesson.courseId === course.id)
      .some((lesson) => lessonOutlineIsPlaceholder(lesson, course));
  });
}

/** Replace seed placeholders on an already-seeded store. No-op when the outline is real. */
function repairPlaceholderOutlines(): void {
  if (!outlinesNeedRepair(readCoursesDb())) return;
  const ts = nowIso();
  writeCoursesDb((db) => {
    applyStoredSyllabus(db, ts);
  });
}

function catalogNeedsEnrichment(
  db: ReturnType<typeof readCoursesDb>,
  instructorIds: Set<string>,
): boolean {
  const codes = new Set(db.courses.map((c) => c.code));
  for (const code of PUBLIC_CATALOG_CODES) {
    if (!codes.has(code)) return true;
  }
  for (const code of ATPL_PACKAGE_LMS_COURSE_CODES) {
    if (!codes.has(code)) return true;
  }
  for (const course of db.courses) {
    const easa = officialPackageSubject(
      String(course.metadata?.subjectCode ?? "").replace(/^ATPL-/, "") ||
        course.code.replace(/^ATPL-/i, ""),
    );
    if (easa && course.metadata?.subjectCode !== easa.code) return true;
    if (easa && course.title !== easa.title) return true;
  }
  for (const course of db.courses) {
    const packageCourse = ATPL_PACKAGE_LMS_COURSE_CODES.includes(course.code);
    if (packageCourse) {
      const lessons = db.lessons.filter((lesson) => lesson.courseId === course.id);
      if (lessons.some((lesson) => isGenericLessonTitle(lesson.title))) return true;
      const modules = db.modules.filter((mod) => mod.courseId === course.id);
      if (modules.some((mod) => isGenericModuleTitle(mod.title))) return true;
    }
  }
  for (const course of db.courses) {
    if (!PUBLIC_CATALOG_CODES.includes(course.code as (typeof PUBLIC_CATALOG_CODES)[number])) {
      continue;
    }
    if (course.status !== "published" || !course.publishedAt) return true;
    if (!course.primaryInstructorId || !instructorIds.has(course.primaryInstructorId)) return true;

    const syllabus = SYLLABUS_BY_CODE[course.code];
    if (!syllabus) continue;
    const modules = db.modules
      .filter((m) => m.courseId === course.id)
      .sort((a, b) => a.order - b.order);
    for (let i = 0; i < Math.min(modules.length, syllabus.length); i += 1) {
      const mod = modules[i]!;
      if (isGenericModuleTitle(mod.title)) return true;
      const lessons = db.lessons
        .filter((l) => l.moduleId === mod.id)
        .sort((a, b) => a.order - b.order);
      if (lessons.some((l) => isGenericLessonTitle(l.title))) return true;
    }
  }
  return false;
}

/** Upsert missing published demo courses on already-seeded stores. */
function ensurePublishedCatalogEnrichment(): void {
  const users = readAuthDb().users;
  const instructor =
    users.find((u) => u.role === ROLES.INSTRUCTOR) ??
    users.find((u) => u.role === ROLES.SUPER_ADMIN);
  const actor = users.find((u) => u.role === ROLES.SUPER_ADMIN)?.id ?? null;
  const ts = nowIso();
  const instructorIds = new Set(users.map((u) => u.id));
  const snapshot = readCoursesDb();
  // Read-only fast path — avoid rewrite races that can drop concurrent creates.
  if (!catalogNeedsEnrichment(snapshot, instructorIds)) return;

  writeCoursesDb((d) => {
    for (const course of d.courses) {
      const easa = officialPackageSubject(
        String(course.metadata?.subjectCode ?? "").replace(/^ATPL-/i, "") ||
          course.code.replace(/^ATPL-/i, ""),
      );
      if (!easa) continue;
      let touched = false;
      if (course.metadata?.subjectCode !== easa.code) {
        course.metadata = { ...course.metadata, subjectCode: easa.code };
        touched = true;
      }
      if (course.title !== easa.title) {
        course.title = easa.title;
        touched = true;
      }
      if (touched) course.updatedAt = ts;
    }

    // Publish older seed drafts that belong in the public catalog.
    for (const course of d.courses) {
      if (!PUBLIC_CATALOG_CODES.includes(course.code as (typeof PUBLIC_CATALOG_CODES)[number])) {
        continue;
      }
      let touched = false;
      if (course.status !== "published" || !course.publishedAt) {
        course.status = "published";
        course.publishedAt = course.publishedAt ?? ts;
        touched = true;
      }
      const orphaned =
        Boolean(course.primaryInstructorId) && !instructorIds.has(course.primaryInstructorId!);
      if (instructor && (!course.primaryInstructorId || orphaned)) {
        course.primaryInstructorId = instructor.id;
        touched = true;
        if (!d.instructors.some((i) => i.courseId === course.id && i.userId === instructor.id)) {
          d.instructors.push({
            id: generateId(),
            courseId: course.id,
            userId: instructor.id,
            role: "primary",
            assignedAt: ts,
          });
        }
      }
      if (touched) course.updatedAt = ts;
    }

    applyStoredSyllabus(d, ts);

    // Package subjects without a written syllabus still used "Lesson 1.1".
    for (const course of d.courses) {
      const easa = officialPackageSubject(
        String(course.metadata?.subjectCode ?? "").replace(/^ATPL-/i, "") ||
          course.code.replace(/^ATPL-/i, ""),
      );
      if (!easa) continue;
      for (const mod of d.modules.filter((row) => row.courseId === course.id)) {
        if (isGenericModuleTitle(mod.title)) {
          mod.title = "First lecture";
          mod.updatedAt = ts;
        }
      }
      for (const lesson of d.lessons.filter((row) => row.courseId === course.id)) {
        if (isGenericLessonTitle(lesson.title)) {
          lesson.title = easa.title;
          lesson.description = lesson.description || easa.shortDescription;
          lesson.updatedAt = ts;
        }
      }
    }

    const existingCodes = new Set(d.courses.map((c) => c.code));
    const theory =
      d.categories.find((c) => c.slug === "atpl-theory") ??
      d.categories.find((c) => c.name.toLowerCase().includes("theory")) ??
      d.categories[0];
    const ops =
      d.categories.find((c) => c.slug === "flight-operations") ??
      d.categories.find((c) => c.name.toLowerCase().includes("operation")) ??
      theory;

    const extras: Array<{
      title: string;
      code: string;
      short: string;
      full: string;
      categoryId: string | null;
      difficulty: Course["difficulty"];
    }> = [
      {
        title: atplPackageSubjectTitle("ATPL-010") ?? "Air Law",
        code: "ATPL-010",
        short: "International and national aviation law for ATPL candidates.",
        full: "Comprehensive coverage of ICAO annexes, EASA regulations, licensing, rules of the air, and aerodrome operations.",
        categoryId: theory?.id ?? null,
        difficulty: "advanced",
      },
      {
        title: atplPackageSubjectTitle("ATPL-031") ?? "Mass and Balance",
        code: "ATPL-031",
        short: "Aircraft loading, CG, and performance implications.",
        full: "Mass & balance theory, documentation, and practical loading scenarios for multi-engine aircraft.",
        categoryId: ops?.id ?? null,
        difficulty: "intermediate",
      },
      {
        title: atplPackageSubjectTitle("ATPL-050") ?? "Meteorology",
        code: "ATPL-050",
        short: "Atmosphere, weather hazards, and operational meteorology.",
        full: "ATPL meteorology covering pressure systems, icing, thunderstorms, and interpreting aviation weather products.",
        categoryId: theory?.id ?? null,
        difficulty: "intermediate",
      },
      {
        title: atplPackageSubjectTitle("ATPL-061") ?? "General Navigation",
        code: "ATPL-061",
        short: "Earth geometry, charts, and navigation techniques.",
        full: "Foundations of general navigation including magnetic variation, rhumb lines, and chart projections.",
        categoryId: theory?.id ?? null,
        difficulty: "advanced",
      },
      {
        title: atplPackageSubjectTitle("ATPL-062") ?? "Radio Navigation",
        code: "ATPL-062",
        short: "VOR, ILS, GNSS, and radio aids for IFR operations.",
        full: "Radio navigation systems used on the ATPL syllabus, from ground-based aids to modern GNSS procedures.",
        categoryId: theory?.id ?? null,
        difficulty: "advanced",
      },
      {
        title: atplPackageSubjectTitle("ATPL-070") ?? "Operational Procedures",
        code: "ATPL-070",
        short: "Airline SOPs, special ops, and abnormal procedures.",
        full: "Operational procedures for transport-category aircraft including special airports, RVSM, and abnormal checklists.",
        categoryId: ops?.id ?? null,
        difficulty: "advanced",
      },
      {
        title: atplPackageSubjectTitle("ATPL-081") ?? "Principles of Flight",
        code: "ATPL-081",
        short: "Aerodynamics for high-performance jet aircraft.",
        full: "Principles of flight covering lift, drag, stability, high-speed flight, and performance implications.",
        categoryId: ops?.id ?? null,
        difficulty: "advanced",
      },
      {
        title: "PPL Ground School Essentials",
        code: "PPL-GS-01",
        short: "Private pilot ground school foundation.",
        full: "Introductory modules covering principles of flight, meteorology basics, and human performance for PPL students.",
        categoryId: ops?.id ?? null,
        difficulty: "beginner",
      },
      ...MISSING_ATPL_PACKAGE_LMS.map((def) => ({
        title: def.title,
        code: def.code,
        short: def.short,
        full: def.full,
        categoryId: def.ops ? (ops?.id ?? null) : (theory?.id ?? null),
        difficulty: "advanced" as Course["difficulty"],
      })),
    ];

    for (const def of extras) {
      if (existingCodes.has(def.code)) continue;
      const courseId = stableCourseId(def.code) || generateId();
      d.courses.push({
        id: courseId,
        title: def.title,
        shortDescription: def.short,
        fullDescription: def.full,
        code: def.code,
        categoryId: def.categoryId,
        thumbnailUrl: "/images/hero-aviation.svg",
        coverImageUrl: "/images/hero-aviation.svg",
        previewVideoUrl: null,
        difficulty: def.difficulty,
        language: "en",
        estimatedDurationMinutes: 2400,
        enrollmentMode: "open",
        deliveryType: "recorded",
        enrollmentOpen: true,
        hidden: false,
        featured: def.code === "ATPL-010",
        displayOrder: d.courses.length + 1,
        status: "published",
        scheduledPublishAt: null,
        primaryInstructorId: instructor?.id ?? null,
        priceAmount: null,
        currency: null,
        tags: ["atpl", "theory"],
        metadata: {
          catalogEnrichment: true,
          ...(officialPackageSubject(def.code.replace(/^ATPL-/i, ""))
            ? { subjectCode: officialPackageSubject(def.code.replace(/^ATPL-/i, ""))!.code }
            : {}),
        },
        createdById: actor,
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
        publishedAt: ts,
        archivedAt: null,
      });
      if (instructor) {
        d.instructors.push({
          id: generateId(),
          courseId,
          userId: instructor.id,
          role: "primary",
          assignedAt: ts,
        });
      }
      const syllabus = SYLLABUS_BY_CODE[def.code] ?? [
        {
          title: "First lecture",
          description: def.full,
          lessons: [{ title: def.title, description: def.full }],
        },
      ];
      syllabus.forEach((modDef, modIndex) => {
        const moduleId = generateId();
        d.modules.push({
          id: moduleId,
          courseId,
          title: modDef.title,
          description: modDef.description,
          order: modIndex + 1,
          estimatedDurationMinutes: 480,
          status: "published",
          visible: true,
          createdAt: ts,
          updatedAt: ts,
        });
        modDef.lessons.forEach((lessonDef, lessonIndex) => {
          d.lessons.push({
            id: generateId(),
            courseId,
            moduleId,
            title: lessonDef.title,
            description: lessonDef.description,
            contentHtml: `<p>${lessonDef.description}</p>`,
            videoUrl: null,
            durationMinutes: 45,
            estimatedStudyMinutes: 90,
            order: lessonIndex + 1,
            previewAvailable: modIndex === 0 && lessonIndex === 0,
            status: "published",
            createdAt: ts,
            updatedAt: ts,
          });
        });
      });
    }

    d.seeded = true;
  });
}

export function ensureCoursesSeeded(): void {
  ensureDemoUsersSeeded();
  const db = readCoursesDb();
  if (db.seeded && db.courses.length > 0) {
    // Placeholder lesson titles are repaired once. A clean store is not rewritten.
    repairPlaceholderOutlines();
    return;
  }

  const users = readAuthDb().users;
  const instructor =
    users.find((u) => u.role === ROLES.INSTRUCTOR) ??
    users.find((u) => u.role === ROLES.SUPER_ADMIN);
  const assistant = users.filter((u) => u.role === ROLES.INSTRUCTOR)[1] ?? instructor;
  const students = users.filter((u) => u.role === ROLES.STUDENT);
  const actor = users.find((u) => u.role === ROLES.SUPER_ADMIN)?.id ?? null;
  const ts = nowIso();

  const categories: CourseCategory[] = [
    {
      id: generateId(),
      name: "ATPL Theory",
      slug: "atpl-theory",
      description: "Airline Transport Pilot Licence theoretical knowledge",
      parentId: null,
      icon: "Plane",
      order: 1,
      visible: true,
      imageUrl: null,
      seoTitle: "ATPL Theory",
      metaDescription: "Airline Transport Pilot Licence theoretical knowledge courses.",
      metadata: {},
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: generateId(),
      name: "Flight Operations",
      slug: "flight-operations",
      description: "Operational procedures and performance",
      parentId: null,
      icon: "Navigation",
      order: 2,
      visible: true,
      imageUrl: null,
      seoTitle: "Flight Operations",
      metaDescription: "Operational procedures and performance training.",
      metadata: {},
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: generateId(),
      name: "Air Law",
      slug: "air-law",
      description: "Regulatory frameworks",
      parentId: null,
      icon: "Scale",
      order: 3,
      visible: true,
      imageUrl: null,
      seoTitle: "Air Law",
      metaDescription: "Regulatory frameworks for professional pilots.",
      metadata: {},
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const atplTheory = categories[0]!;
  const flightOps = categories[1]!;

  // Subcategory under ATPL Theory
  const sub: CourseCategory = {
    id: generateId(),
    name: "010 Air Law",
    slug: "010-air-law",
    description: "EASA ATPL 010 subject",
    parentId: atplTheory.id,
    icon: "BookOpen",
    order: 1,
    visible: true,
    imageUrl: null,
    seoTitle: "010 Air Law",
    metaDescription: "EASA ATPL 010 subject.",
    metadata: { subjectCode: "010" },
    createdAt: ts,
    updatedAt: ts,
  };
  categories.push(sub);

  const courseDefs: Array<{
    title: string;
    code: string;
    short: string;
    full: string;
    categoryId: string;
    status: Course["status"];
    difficulty: Course["difficulty"];
    enrollmentMode: Course["enrollmentMode"];
  }> = [
    {
      title: atplPackageSubjectTitle("ATPL-010") ?? "Air Law",
      code: "ATPL-010",
      short: "International and national aviation law for ATPL candidates.",
      full: "Comprehensive coverage of ICAO annexes, EASA regulations, licensing, rules of the air, and aerodrome operations required for ATPL theoretical knowledge.",
      categoryId: sub.id,
      status: "published",
      difficulty: "advanced",
      enrollmentMode: "manual",
    },
    {
      title: atplPackageSubjectTitle("ATPL-031") ?? "Mass and Balance",
      code: "ATPL-031",
      short: "Aircraft loading, CG, and performance implications.",
      full: "Mass & balance theory, documentation, and practical loading scenarios for multi-engine aircraft.",
      categoryId: flightOps.id,
      status: "published",
      difficulty: "intermediate",
      enrollmentMode: "open",
    },
    {
      title: atplPackageSubjectTitle("ATPL-050") ?? "Meteorology",
      code: "ATPL-050",
      short: "Atmosphere, weather hazards, and operational meteorology.",
      full: "ATPL meteorology covering pressure systems, icing, thunderstorms, and interpreting aviation weather products for dispatch and flight.",
      categoryId: atplTheory.id,
      status: "published",
      difficulty: "intermediate",
      enrollmentMode: "open",
    },
    {
      title: atplPackageSubjectTitle("ATPL-061") ?? "General Navigation",
      code: "ATPL-061",
      short: "Earth geometry, charts, and navigation techniques.",
      full: "Foundations of general navigation including magnetic variation, rhumb lines, and chart projections.",
      categoryId: atplTheory.id,
      status: "published",
      difficulty: "advanced",
      enrollmentMode: "open",
    },
    {
      title: atplPackageSubjectTitle("ATPL-062") ?? "Radio Navigation",
      code: "ATPL-062",
      short: "VOR, ILS, GNSS, and radio aids for IFR operations.",
      full: "Radio navigation systems used on the ATPL syllabus, from ground-based aids to modern GNSS procedures and approach design.",
      categoryId: atplTheory.id,
      status: "published",
      difficulty: "advanced",
      enrollmentMode: "open",
    },
    {
      title: atplPackageSubjectTitle("ATPL-070") ?? "Operational Procedures",
      code: "ATPL-070",
      short: "Airline SOPs, special ops, and abnormal procedures.",
      full: "Operational procedures for transport-category aircraft including special airports, RVSM, and abnormal/emergency checklists.",
      categoryId: flightOps.id,
      status: "published",
      difficulty: "advanced",
      enrollmentMode: "manual",
    },
    {
      title: atplPackageSubjectTitle("ATPL-081") ?? "Principles of Flight",
      code: "ATPL-081",
      short: "Aerodynamics for high-performance jet aircraft.",
      full: "Principles of flight covering lift, drag, stability, high-speed flight, and performance implications for ATPL candidates.",
      categoryId: flightOps.id,
      status: "published",
      difficulty: "advanced",
      enrollmentMode: "open",
    },
    ...MISSING_ATPL_PACKAGE_LMS.map((def) => ({
      title: def.title,
      code: def.code,
      short: def.short,
      full: def.full,
      categoryId: def.ops ? flightOps.id : atplTheory.id,
      status: "published" as Course["status"],
      difficulty: "advanced" as Course["difficulty"],
      enrollmentMode: "open" as Course["enrollmentMode"],
    })),
    {
      title: "PPL Ground School Essentials",
      code: "PPL-GS-01",
      short: "Private pilot ground school foundation.",
      full: "Introductory modules covering principles of flight, meteorology basics, and human performance for PPL students.",
      categoryId: flightOps.id,
      status: "published",
      difficulty: "beginner",
      enrollmentMode: "open",
    },
  ];

  const courses: Course[] = [];
  const modules: CourseModule[] = [];
  const lessons: Lesson[] = [];
  const resources: LessonResource[] = [];
  const instructors: CourseInstructorAssignment[] = [];
  const enrollments: Enrollment[] = [];

  for (const def of courseDefs) {
    const courseId = stableCourseId(def.code) || generateId();
    const course: Course = {
      id: courseId,
      title: def.title,
      shortDescription: def.short,
      fullDescription: def.full,
      code: def.code,
      categoryId: def.categoryId,
      thumbnailUrl: "/images/hero-aviation.svg",
      coverImageUrl: "/images/hero-aviation.svg",
      previewVideoUrl: null,
      difficulty: def.difficulty,
      language: "en",
      estimatedDurationMinutes: 2400,
      enrollmentMode: def.enrollmentMode,
      deliveryType: "recorded",
      enrollmentOpen: def.enrollmentMode === "open",
      hidden: false,
      featured: def.code === "ATPL-010",
      displayOrder: courses.length + 1,
      status: def.status,
      scheduledPublishAt: null,
      primaryInstructorId: instructor?.id ?? null,
      priceAmount: null,
      currency: null,
      tags: ["atpl", "theory"],
      metadata: officialPackageSubject(def.code.replace(/^ATPL-/i, ""))
        ? { subjectCode: officialPackageSubject(def.code.replace(/^ATPL-/i, ""))!.code }
        : {},
      createdById: actor,
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
      publishedAt: def.status === "published" ? ts : null,
      archivedAt: null,
    };
    courses.push(course);

    if (instructor) {
      instructors.push({
        id: generateId(),
        courseId,
        userId: instructor.id,
        role: "primary",
        assignedAt: ts,
      });
    }
    if (assistant && assistant.id !== instructor?.id) {
      instructors.push({
        id: generateId(),
        courseId,
        userId: assistant.id,
        role: "assistant",
        assignedAt: ts,
      });
    }

    // Two modules × two lessons for structure demo
    for (let m = 1; m <= 2; m++) {
      const moduleId = generateId();
      modules.push({
        id: moduleId,
        courseId,
        title: `Module ${m}`,
        description: `Core content block ${m} for ${def.code}`,
        order: m,
        estimatedDurationMinutes: 480,
        status: def.status === "published" ? "published" : "draft",
        visible: true,
        createdAt: ts,
        updatedAt: ts,
      });

      for (let l = 1; l <= 2; l++) {
        const lessonId = generateId();
        lessons.push({
          id: lessonId,
          courseId,
          moduleId,
          title: `Lesson ${m}.${l}`,
          description: `Lesson ${l} in module ${m}`,
          contentHtml: `<p>Learning objectives for <strong>${def.code}</strong>. Module ${m}, Lesson ${l}.</p><ul><li>Understand key concepts</li><li>Apply regulatory references</li></ul>`,
          videoUrl: null,
          durationMinutes: 45,
          estimatedStudyMinutes: 90,
          order: l,
          previewAvailable: m === 1 && l === 1,
          status: def.status === "published" ? "published" : "draft",
          createdAt: ts,
          updatedAt: ts,
        });

        resources.push({
          id: generateId(),
          lessonId,
          title: `${def.code} handout M${m}L${l}`,
          type: "pdf",
          url: "https://example.com/resources/sample.pdf",
          fileName: `${def.code}-m${m}-l${l}.pdf`,
          mimeType: "application/pdf",
          sizeBytes: 245760,
          downloadable: true,
          order: 1,
          createdAt: ts,
          updatedAt: ts,
        });
      }
    }

    // Enroll first two active students into first published course
    if (def.status === "published" && students.length) {
      for (const s of students.slice(0, 2)) {
        if (s.status === "suspended") continue;
        enrollments.push({
          id: generateId(),
          courseId,
          studentId: s.id,
          status: "approved",
          enrolledById: actor,
          enrolledAt: ts,
          approvedAt: ts,
          completedAt: null,
          droppedAt: null,
          suspendedAt: null,
          notes: "Seed enrollment",
          updatedAt: ts,
        });
      }
    }
  }

  writeCoursesDb((d) => {
    d.categories = categories;
    d.courses = courses;
    d.modules = modules;
    d.lessons = lessons;
    d.resources = resources;
    d.instructors = instructors;
    d.enrollments = enrollments;
    d.progress = [];
    d.seeded = true;
  });

  ensurePublishedCatalogEnrichment();
  ensureCustomerJourneyCourses();
}
