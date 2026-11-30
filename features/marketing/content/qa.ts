import { ATPL_COMPLETE_PACKAGE_NAME } from "@/constants/atpl-complete-package";
import { PROGRAMME_TERMS } from "@/constants/programme-terms";
import { PRODUCTION_SITE_URL } from "@/lib/site-origin";

export type QaTopic = "courses" | "certificates" | "enrolment";

export type QaItem = {
  topic: QaTopic;
  q: string;
  a: string;
};

export const QA_TOPIC_LABELS: Record<QaTopic, string> = {
  courses: "Courses",
  certificates: "Certificates",
  enrolment: "Enrolment",
};

export const QA_ITEMS: readonly QaItem[] = [
  {
    topic: "courses",
    q: "What programmes can I study on Aviator Pass?",
    a: "Online Courses cover four pathways: Basics of Aviation (Foundation), Private Pilot License ground school, the live ATPL Complete Package, and ELP Mock Exams Live. Every programme is taught by EASA Certified Instructors.",
  },
  {
    topic: "courses",
    q: `What is ${PROGRAMME_TERMS.basics.title} (Foundation)?`,
    a: `${PROGRAMME_TERMS.basics.title} is the foundation programme for new students. One course page offers two packages: a 10-hour recorded self-paced lane, or live one-to-one instruction over two weeks. Both include a certificate on successful completion.`,
  },
  {
    topic: "courses",
    q: `What is the ${PROGRAMME_TERMS.ppl.title} (PPL) course?`,
    a: `${PROGRAMME_TERMS.ppl.title} is ground school on Aviator Pass. Choose recorded sequential modules (about 100 hours) or live one-to-one lectures over eight weeks. Both packages include assessments and a certificate on successful completion.`,
  },
  {
    topic: "courses",
    q: `What is included in the ${ATPL_COMPLETE_PACKAGE_NAME}?`,
    a: "All 13 ATPL theory subjects on one review page, with live instruction only. There are no separate subject checkouts and no student recordings. You review the subjects, then choose a package.",
  },
  {
    topic: "courses",
    q: "Who teaches the courses?",
    a: "All programmes are taught by EASA Certified Instructors, one of Aviator Pass’s strongest academic commitments.",
  },
  {
    topic: "courses",
    q: "Is training live or recorded?",
    a: "ATPL Course sessions are LIVE. Recordings are not available to students. Basics of Aviation and PPL each offer a Recorded package and a Live One-to-One package on the same course page. ELP mock exams are live.",
  },
  {
    topic: "courses",
    q: "Which platform will you teach me from?",
    a: "We proudly use the Pilot100 ATPL Question Bank. Through our collaboration with Pilot100, our students also receive an exclusive discount on their subscription.",
  },
  {
    topic: "certificates",
    q: "Do I receive a certificate?",
    a: "Yes. Basics of Aviation and PPL issue a certificate on successful completion. ATPL progress includes verifiable certificates as you demonstrate competency. ELP Mock Exams issue an Aviator Pass certificate after the examiner approves the session.",
  },
  {
    topic: "certificates",
    q: "Are Aviator Pass certificates an official EASA licence?",
    a: "No. Aviator Pass certificates confirm training completion on this platform. They are not an EASA licence or a civil-aviation authority rating. Your national authority issues licences after its own exams and flight tests.",
  },
  {
    topic: "certificates",
    q: "How do I view or verify a certificate?",
    a: `After a certificate is issued it appears in your student account. Anyone can confirm a code on the public verification page at ${PRODUCTION_SITE_URL}/verify/certificate.`,
  },
  {
    topic: "enrolment",
    q: "Do I need an account before I pay?",
    a: "No. Choose this package, complete checkout with your start date and first-lecture time, then pay. After a successful payment we create your student account automatically and email a password setup link.",
  },
  {
    topic: "enrolment",
    q: "What happens after payment?",
    a: "You land on a welcome page. Your course is activated, an invoice is available, and you can continue to the student dashboard once you set your password. For ATPL, the start date and first-lecture time you chose at checkout are provisional until TKI 1 confirms the final schedule.",
  },
  {
    topic: "enrolment",
    q: "Can I choose when I start?",
    a: "Yes. On the ATPL payment page you choose a study start date and a suitable time for the first lecture. The choice must be at least 72 hours from the moment you pay. That request is provisional and subject to final coordination with the Chief Theoretical Knowledge Instructor (TKI 1).",
  },
  {
    topic: "enrolment",
    q: "Which currency will I be charged in?",
    a: "Stripe selects the Price for your country (for example USD, GBP, EUR, AED, SAR, KWD). We never convert rates inside the app.",
  },
  {
    topic: "enrolment",
    q: "Can I use Apple Pay or Google Pay?",
    a: "Yes, when Stripe makes them available for your country and device. Cards, Link, and local methods also appear automatically at Checkout.",
  },
  {
    topic: "enrolment",
    q: "I already have an Aviator Pass account.",
    a: "Pay with the same email. We attach the purchase to your existing student profile and activate the course, we do not create a second user.",
  },
  {
    topic: "enrolment",
    q: "What if payment fails?",
    a: "No account is created and no seat is reserved. You can retry checkout when you are ready.",
  },
];

export const QA_PAGE = {
  kicker: "Frequently asked questions",
  title: "Q&A",
  intro:
    "Start with the programmes: Foundation, PPL, ATPL, and certificates. Enrolment and payment answers follow.",
  heading: "Courses, certificates, then enrolment",
} as const;
