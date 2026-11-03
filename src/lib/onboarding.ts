// Onboarding questions asked once after signup. The answers are saved on the user's
// Supabase metadata (user_metadata.onboarding) and summarised in the admin Onboarding tab.

export type OnboardingAnswers = {
  url?: string;
  site?: string;
  goal?: string;
  experience?: string;
  trust?: string[];
  blocker?: string;
  source?: string;
  skipped?: boolean;
  // false while the user is still on the last screen (answers saved, plan not chosen yet).
  completed?: boolean;
  at?: string;
};

// Finished or skipped. Answers saved before the completed flag existed count as finished.
export const onboardingDone = (value: OnboardingAnswers | null | undefined) => !!value && value.completed !== false;

export type Question = {
  key: "site" | "goal" | "experience" | "trust" | "source";
  title: string;
  help: string;
  multi?: boolean;
  options: [value: string, label: string][];
};

export const QUESTIONS: Question[] = [
  {
    key: "site",
    title: "What do you want to promote?",
    help: "We'll set up your first run for it.",
    options: [["business", "My business website"], ["blog", "A blog"], ["store", "An online store"], ["youtube", "A YouTube channel or video"], ["clients", "Client websites (agency)"]],
  },
  {
    key: "goal",
    title: "What's your main goal?",
    help: "Pick the one that matters most right now.",
    options: [["indexing", "Get my pages found and indexed faster"], ["ranking", "Rank higher on Google"], ["traffic", "Get more website traffic"], ["views", "Get more YouTube views"], ["clients", "Do SEO work for clients"]],
  },
  {
    key: "experience",
    title: "Have you used backlink tools before?",
    help: "So we know how much to explain.",
    options: [["new", "No, this is my first time"], ["free", "Yes, free tools"], ["paid", "Yes, I've paid for backlinks or SEO"]],
  },
  {
    key: "trust",
    title: "What would make you confident to pay for a plan?",
    help: "Choose all that apply. Honest answers help us improve.",
    multi: true,
    options: [["proof", "Proof that my links are really live"], ["results", "Seeing my site get crawled or indexed first"], ["price", "A lower price"], ["person", "Talking to a real person first"], ["refund", "A clear refund guarantee"], ["more", "More links per run"], ["nothing", "I'm not planning to pay"]],
  },
  {
    key: "source",
    title: "How did you find us?",
    help: "Last one.",
    options: [["google", "Google search"], ["youtube", "YouTube"], ["ai", "ChatGPT or another AI"], ["friend", "A friend or colleague"], ["social", "Social media"], ["other", "Somewhere else"]],
  },
];

export const answerLabel = (key: Question["key"], value: string) =>
  QUESTIONS.find(q => q.key === key)?.options.find(([v]) => v === value)?.[1] ?? value;
