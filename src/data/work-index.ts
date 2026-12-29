// The home page work index, in story order. Public names only.
// `page` is the case-study slug once that page exists.
export interface WorkRow {
  id: string;
  name: string;
  tags: string[];
  angle: string;
  /** Work-section filter: a website someone visits, or a product someone uses. */
  kind: "website" | "product";
  page?: string;
  /** What a visitor is looking at, for work shown under its own name. */
  status?: string;
  /** Live site for work that has no case-study page of its own. */
  href?: string;
  /** Peek colour, for items without a hand-built folder peek. */
  accent?: string;
}

export const workIndex: WorkRow[] = [
  {
    id: "therapy-documentation",
    kind: "product",
    name: "Therapy Documentation Platform",
    tags: ["Healthcare", "Compliance"],
    angle:
      "The product holds Medicare's rules, so clinicians don't have to. A note can't be written out of order.",
    page: "therapy-documentation",
  },
  {
    id: "clinical-copilot",
    kind: "product",
    name: "Clinical Copilot Overlay",
    tags: ["Healthcare", "AI copilot"],
    angle: "Say one sentence. It finds the patient and the device, and asks only for what it can't know.",
    page: "clinical-copilot",
  },
  {
    id: "uzair-site",
    status: "Live site",
    kind: "website",
    name: "Uzair Ahmed SEO",
    tags: ["Website", "Design + build"],
    angle: "An SEO consultant's own site, designed and built in two weeks. What he does on the first screen, one way to get in touch.",
    page: "uzair-site",
    href: "https://www.uzairahmedseo.com/",
    accent: "#16a34a",
  },
  {
    id: "claims-agent-console",
    kind: "product",
    name: "Claims Agent Console",
    tags: ["Healthcare", "AI agents"],
    angle: "Five agents move every claim. I designed the moment they stop and a person steps in.",
    page: "claims-agent-console",
  },
  {
    id: "clicker",
    status: "Working demo",
    kind: "product",
    name: "Clicker",
    tags: ["ERP", "Own product"],
    angle: "A custom SaaS any business can shape with an industry pack and five questions. Designed and built solo.",
    page: "clicker",
  },
  {
    id: "hh-global",
    status: "Live site",
    kind: "website",
    name: "HH Global",
    tags: ["E-commerce", "Shipped"],
    angle: "A wholesale store the owner runs alone. Quotes, not carts. Designed, built and launched solo.",
    page: "hh-global",
  },
  {
    id: "istyme",
    status: "In testing",
    kind: "product",
    name: "isTyme",
    tags: ["Marketplace", "Mobile"],
    angle: "Hire someone nearby, or find work, in one app. Built so two strangers can trust each other.",
    page: "istyme",
  },
  {
    id: "pilgrim-transport",
    kind: "website",
    name: "Pilgrim Transport Booking",
    tags: ["Web", "Travel"],
    angle: "An agent built the site. I gave back what people need from it.",
    page: "pilgrim-transport",
  },
  {
    id: "quick-service-app",
    kind: "product",
    name: "Quick-Service Ordering App",
    tags: ["Mobile", "UX audit"],
    angle: "An audit of 46 screens. The app was well made; the model around it was leaking orders.",
    page: "quick-service-app",
  },
];

export const beliefs = [
  {
    icon: "crosshair",
    text: "I solve the problem, not the tool.",
    note: "Tools, hype and skill boundaries don't decide the answer.",
    proof: ["pilgrim-transport", "quick-service-app"],
  },
  {
    icon: "steering-wheel",
    text: "I ship with agents; people stay in charge.",
    note: "They draft and I decide, the way a lead works with a fast team.",
    proof: ["clinical-copilot", "claims-agent-console"],
  },
  {
    icon: "compass",
    text: "I'm at home in ambiguity.",
    note: "Unclear briefs and new domains are where the work starts.",
    proof: ["clicker", "istyme"],
  },
  {
    icon: "signature",
    text: "I own the consequences.",
    note: "Including what goes wrong after it ships.",
    proof: ["therapy-documentation", "hh-global"],
  },
];
