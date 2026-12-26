import {
  SUPPORTED_RECRUITER_ROLES,
  type CompanyCategory,
  type InterviewRoundType,
} from "../models/company-profile.model";
import type { InterviewDifficulty } from "../models/interview.model";

export interface CompanyProfileSeed {
  slug: string;
  name: string;
  shortCode: string;
  brandAccent: string;
  category: CompanyCategory;
  tagline: string;
  description: string;
  styleGuide: {
    interviewerTone: string;
    emphasisAreas: string[];
    evaluationFocus: string[];
    typicalPatterns: string[];
    difficultyBias: InterviewDifficulty;
  };
  defaultRounds: InterviewRoundType[];
  supportedRoles: string[];
  performanceStandards: {
    strongThreshold: number;
    passingThreshold: number;
    rubricNote: string;
  };
}

export const DEFAULT_COMPANY_PROFILES: CompanyProfileSeed[] = [
  {
    slug: "google",
    name: "Google",
    shortCode: "G",
    brandAccent: "#4285F4",
    category: "product",
    tagline: "Algorithmic rigor, scalability, and structured reasoning.",
    description:
      "Configurable product-company simulation focusing on algorithmic complexity, clean abstractions, edge-case analysis, and distributed system trade-offs.",
    styleGuide: {
      interviewerTone: "Analytical, calm, and probing on time/space complexity and edge cases.",
      emphasisAreas: ["Data Structures & Algorithms", "Complexity Analysis", "System Design", "Clean Code"],
      evaluationFocus: ["Optimal algorithmic thinking", "Edge-case rigor", "Clear trade-off articulation"],
      typicalPatterns: ["Open-ended optimization follow-ups", "Scale-from-small-to-large scenarios", "Ambiguity clarification"],
      difficultyBias: "advanced",
    },
    defaultRounds: ["dsa_coding", "technical", "system_design", "managerial"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 84,
      passingThreshold: 70,
      rubricNote: "Simulation benchmark prioritizes optimal solutions, clear Big-O reasoning, and structured communication.",
    },
  },
  {
    slug: "amazon",
    name: "Amazon",
    shortCode: "A",
    brandAccent: "#F59E0B",
    category: "product",
    tagline: "Ownership, customer-obsessed design, and STAR-structured depth.",
    description:
      "Configurable simulation balancing strong DSA & system design fundamentals with behavioral scenarios emphasizing ownership, metrics, and pragmatic execution.",
    styleGuide: {
      interviewerTone: "Direct, pragmatic, and interested in measurable outcomes and trade-offs.",
      emphasisAreas: ["Problem Solving", "Leadership Principles (STAR)", "Operational Excellence", "System Design"],
      evaluationFocus: ["Structured behavioral examples", "Production reliability mindset", "Data-driven decisions"],
      typicalPatterns: ["Why this trade-off questions", "Dive-deep probes on past projects", "Scalability bottlenecks"],
      difficultyBias: "intermediate",
    },
    defaultRounds: ["dsa_coding", "system_design", "managerial", "hr"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 82,
      passingThreshold: 68,
      rubricNote: "Simulation benchmark looks for balanced engineering execution and concrete, ownership-oriented behavioral responses.",
    },
  },
  {
    slug: "microsoft",
    name: "Microsoft",
    shortCode: "M",
    brandAccent: "#0EA5E9",
    category: "product",
    tagline: "Engineering fundamentals, collaboration, and architecture clarity.",
    description:
      "Configurable simulation centered on core computer science foundations, maintainable design patterns, debugging intuition, and collaborative problem-solving.",
    styleGuide: {
      interviewerTone: "Supportive, collaborative, and focused on engineering clarity and design rationale.",
      emphasisAreas: ["Core CS & OOP", "DSA", "System Design", "Maintainability & Testing"],
      evaluationFocus: ["Modular code thinking", "Collaboration & learning agility", "Thorough debugging reasoning"],
      typicalPatterns: ["Iterative design evolution", "Real-world reliability scenarios", "Design pattern trade-offs"],
      difficultyBias: "intermediate",
    },
    defaultRounds: ["technical", "dsa_coding", "project_discussion", "managerial"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 80,
      passingThreshold: 67,
      rubricNote: "Simulation benchmark emphasizes clean architecture, solid CS fundamentals, and clear collaborative communication.",
    },
  },
  {
    slug: "tcs",
    name: "TCS",
    shortCode: "TCS",
    brandAccent: "#6366F1",
    category: "service",
    tagline: "Programming fundamentals, core CS clarity, and strong communication.",
    description:
      "Configurable service-company simulation emphasizing programming basics, DBMS/SQL, OOP, operating systems, project explanations, and client-ready communication.",
    styleGuide: {
      interviewerTone: "Professional, encouraging, and focused on conceptual clarity and practical readiness.",
      emphasisAreas: ["Programming Fundamentals", "OOP & DBMS/SQL", "Core CS Concepts", "Communication"],
      evaluationFocus: ["Foundational accuracy", "Project understanding", "Professional articulation & adaptability"],
      typicalPatterns: ["Compare-and-contrast CS questions", "SQL & normalization basics", "Academic/project walkthroughs"],
      difficultyBias: "beginner",
    },
    defaultRounds: ["technical", "project_discussion", "hr"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 76,
      passingThreshold: 60,
      rubricNote: "Simulation benchmark values reliable CS fundamentals, clarity of explanation, and strong interpersonal readiness.",
    },
  },
  {
    slug: "infosys",
    name: "Infosys",
    shortCode: "IN",
    brandAccent: "#2563EB",
    category: "service",
    tagline: "Balanced technical foundations, database literacy, and structured delivery.",
    description:
      "Configurable simulation covering core programming, SQL/DBMS queries, basic algorithms, project methodology, and scenario-based HR discussions.",
    styleGuide: {
      interviewerTone: "Structured, courteous, and focused on practical application of fundamentals.",
      emphasisAreas: ["Core Programming", "DBMS & SQL", "Basic DSA", "SDLC & Teamwork"],
      evaluationFocus: ["Concept-to-code clarity", "Logical reasoning", "Professional adaptability"],
      typicalPatterns: ["Practical coding concepts", "Database relationship queries", "Team conflict scenarios"],
      difficultyBias: "beginner",
    },
    defaultRounds: ["technical", "dsa_coding", "project_discussion", "hr"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 76,
      passingThreshold: 62,
      rubricNote: "Simulation benchmark rewards dependable core technical skills and structured, concise explanations.",
    },
  },
  {
    slug: "wipro",
    name: "Wipro",
    shortCode: "W",
    brandAccent: "#8B5CF6",
    category: "service",
    tagline: "Core CS concepts, problem-solving basics, and project ownership.",
    description:
      "Configurable simulation evaluating foundational programming, networking/OS essentials, database knowledge, and clear HR communication.",
    styleGuide: {
      interviewerTone: "Warm, methodical, and focused on verifying genuine understanding over memorization.",
      emphasisAreas: ["OOP & Core Language", "OS & Networks Basics", "SQL & DBMS", "HR Readiness"],
      evaluationFocus: ["Fundamental conceptual grip", "Willingness to learn", "Clear structured answers"],
      typicalPatterns: ["Concept definitions with examples", "Project architecture basics", "Situational HR prompts"],
      difficultyBias: "beginner",
    },
    defaultRounds: ["technical", "project_discussion", "hr"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 75,
      passingThreshold: 60,
      rubricNote: "Simulation benchmark emphasizes steady fundamentals, project fluency, and calm communication.",
    },
  },
  {
    slug: "accenture",
    name: "Accenture",
    shortCode: "AC",
    brandAccent: "#A855F7",
    category: "service",
    tagline: "Applied tech problem-solving, client communication, and versatility.",
    description:
      "Configurable consulting-style simulation combining core technical fundamentals, cloud/API awareness, project impact, and stakeholder communication.",
    styleGuide: {
      interviewerTone: "Consultative, engaging, and focused on business impact alongside technical basics.",
      emphasisAreas: ["Applied Problem-Solving", "APIs & Databases", "Agile/SDLC", "Client Communication"],
      evaluationFocus: ["Clarity for mixed audiences", "Troubleshooting mindset", "Project impact framing"],
      typicalPatterns: ["Scenario-based debugging", "End-to-end delivery trade-offs", "Collaboration & prioritization"],
      difficultyBias: "intermediate",
    },
    defaultRounds: ["technical", "project_discussion", "managerial", "hr"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 78,
      passingThreshold: 63,
      rubricNote: "Simulation benchmark evaluates technical versatility paired with clear business-oriented communication.",
    },
  },
  {
    slug: "startups",
    name: "Startups",
    shortCode: "ST",
    brandAccent: "#0D9488",
    category: "startup",
    tagline: "Ship-fast pragmatism, full-stack ownership, and adaptability.",
    description:
      "Configurable fast-paced startup simulation focused on practical engineering decisions, end-to-end project depth, debugging real bugs, and high adaptability.",
    styleGuide: {
      interviewerTone: "Energetic, conversational, and deeply focused on hands-on shipping and trade-offs.",
      emphasisAreas: ["Practical Engineering", "Project Architecture", "Full-Stack Problem Solving", "Ownership & Speed"],
      evaluationFocus: ["Pragmatic MVP vs scale thinking", "Hands-on debugging fluency", "End-to-end product sense"],
      typicalPatterns: ["How would you build this in a week?", "Production outage debugging", "Real trade-offs in your projects"],
      difficultyBias: "intermediate",
    },
    defaultRounds: ["technical", "project_discussion", "system_design", "hr"],
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    performanceStandards: {
      strongThreshold: 80,
      passingThreshold: 65,
      rubricNote: "Simulation benchmark prioritizes practical shipping instinct, project ownership, and adaptability under constraints.",
    },
  },
];
