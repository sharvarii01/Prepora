export interface AchievementSeed {
  key: string;
  name: string;
  description: string;
  icon: string;
  rarity: "common" | "rare" | "epic";
  criteriaLabel: string;
  xpReward: number;
}

export const DEFAULT_ACHIEVEMENTS: AchievementSeed[] = [
  {
    key: "first_challenge",
    name: "First Challenge",
    description: "Submitted and completed your very first Peer Challenge Arena prompt.",
    icon: "flag",
    rarity: "common",
    criteriaLabel: "Complete 1 challenge",
    xpReward: 25,
  },
  {
    key: "consistency_champion",
    name: "Consistency Champion",
    description: "Maintained a daily challenge streak for 3 consecutive days.",
    icon: "flame",
    rarity: "rare",
    criteriaLabel: "Reach a 3-day streak",
    xpReward: 60,
  },
  {
    key: "week_warrior",
    name: "Week Warrior",
    description: "Reached your weekly goal of 5 completed challenges in a single week.",
    icon: "calendar-check",
    rarity: "rare",
    criteriaLabel: "Complete 5 challenges in one week",
    xpReward: 75,
  },
  {
    key: "technical_master",
    name: "Technical Master",
    description: "Scored 85 or higher on a Technical challenge evaluation.",
    icon: "cpu",
    rarity: "rare",
    criteriaLabel: "Score ≥ 85 in Technical",
    xpReward: 50,
  },
  {
    key: "problem_solver",
    name: "Problem Solver",
    description: "Scored 80 or higher on a DSA or Aptitude challenge.",
    icon: "puzzle",
    rarity: "rare",
    criteriaLabel: "Score ≥ 80 in DSA or Aptitude",
    xpReward: 50,
  },
  {
    key: "communication_ace",
    name: "Communication Ace",
    description: "Demonstrated strong clarity with ≥ 85 on Communication Skills or HR.",
    icon: "message-circle",
    rarity: "rare",
    criteriaLabel: "Score ≥ 85 in Communication/HR",
    xpReward: 50,
  },
  {
    key: "interview_pro",
    name: "Interview Pro",
    description: "Completed 10 challenges while maintaining an average score ≥ 75.",
    icon: "trophy",
    rarity: "epic",
    criteriaLabel: "10 completed & avg score ≥ 75",
    xpReward: 120,
  },
  {
    key: "xp_centurion",
    name: "XP Centurion",
    description: "Earned 500 or more total XP in the Peer Challenge Arena.",
    icon: "sparkles",
    rarity: "epic",
    criteriaLabel: "Accumulate ≥ 500 XP",
    xpReward: 100,
  },
];
