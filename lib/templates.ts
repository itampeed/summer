import type { Task } from "./types";

const id = () => Math.random().toString(36).slice(2, 10);

export const STARTER_TASKS: Task[] = [
  { id: id(), title: "Wake up before 8 AM", emoji: "☀️", category: "health" },
  { id: id(), title: "Morning prayer / meditation", emoji: "🕊️", category: "spiritual" },
  { id: id(), title: "Drink 8 glasses of water", emoji: "💧", category: "health" },
  { id: id(), title: "Study for 1 hour", emoji: "📚", category: "study" },
  { id: id(), title: "Read a book (20 min)", emoji: "📖", category: "study" },
  { id: id(), title: "Exercise / walk (30 min)", emoji: "🏃", category: "health" },
  { id: id(), title: "Help at home", emoji: "🏠", category: "personal" },
  { id: id(), title: "Hobby time", emoji: "🎨", category: "fun" },
  { id: id(), title: "Sleep by 11 PM", emoji: "🌙", category: "health" },
];

export type TemplatePack = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  tasks: Omit<Task, "id">[];
};

export const TEMPLATE_PACKS: TemplatePack[] = [
  {
    id: "summer-basics",
    name: "Summer Basics",
    emoji: "🌞",
    description: "A balanced daily routine for summer vacation",
    tasks: [
      { title: "Wake up before 8 AM", emoji: "☀️", category: "health" },
      { title: "Make your bed", emoji: "🛏️", category: "personal" },
      { title: "Drink water (8 glasses)", emoji: "💧", category: "health" },
      { title: "Study for 1 hour", emoji: "📚", category: "study" },
      { title: "Read 20 minutes", emoji: "📖", category: "study" },
      { title: "Exercise / play outside", emoji: "🏃", category: "health" },
      { title: "Help at home", emoji: "🏠", category: "personal" },
      { title: "Sleep by 11 PM", emoji: "🌙", category: "health" },
    ],
  },
  {
    id: "scholar",
    name: "Summer Scholar",
    emoji: "🎓",
    description: "For students preparing for the next school year",
    tasks: [
      { title: "Math practice (45 min)", emoji: "➗", category: "study" },
      { title: "Read a chapter", emoji: "📖", category: "study" },
      { title: "Vocabulary / language (15 min)", emoji: "🔤", category: "study" },
      { title: "Revise old notes", emoji: "📝", category: "study" },
      { title: "Work on a project", emoji: "💡", category: "study" },
      { title: "Exercise (20 min)", emoji: "🏃", category: "health" },
      { title: "Sleep 8 hours", emoji: "🌙", category: "health" },
    ],
  },
  {
    id: "balanced-muslim",
    name: "Balanced Day",
    emoji: "🕌",
    description: "Faith, study, health, and family time",
    tasks: [
      { title: "Fajr prayer", emoji: "🌅", category: "spiritual" },
      { title: "Read Quran (1 page)", emoji: "📿", category: "spiritual" },
      { title: "Dhuhr prayer", emoji: "☀️", category: "spiritual" },
      { title: "Asr prayer", emoji: "🌤️", category: "spiritual" },
      { title: "Maghrib prayer", emoji: "🌇", category: "spiritual" },
      { title: "Isha prayer", emoji: "🌙", category: "spiritual" },
      { title: "Study (1 hour)", emoji: "📚", category: "study" },
      { title: "Exercise (30 min)", emoji: "🏃", category: "health" },
      { title: "Help parents", emoji: "🤲", category: "personal" },
    ],
  },
  {
    id: "creative",
    name: "Creative Kid",
    emoji: "🎨",
    description: "Build creative habits during the break",
    tasks: [
      { title: "Draw or paint", emoji: "🎨", category: "fun" },
      { title: "Write in journal", emoji: "✍️", category: "personal" },
      { title: "Practice an instrument", emoji: "🎸", category: "fun" },
      { title: "Read 30 minutes", emoji: "📖", category: "study" },
      { title: "Try a new recipe", emoji: "🍳", category: "fun" },
      { title: "Outdoor play", emoji: "⚽", category: "health" },
      { title: "Limited screen time", emoji: "📵", category: "personal" },
    ],
  },
];
