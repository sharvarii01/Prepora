export interface PasswordRuleResult {
  id: string;
  label: string;
  passed: boolean;
}

export interface PasswordEvaluation {
  rules: PasswordRuleResult[];
  score: number; // 0 to 5
  strengthLabel: "Too weak" | "Weak" | "Fair" | "Strong" | "Very strong";
  isValid: boolean;
}

export function evaluatePassword(password: string): PasswordEvaluation {
  const rules: PasswordRuleResult[] = [
    { id: "length", label: "At least 8 characters", passed: password.length >= 8 },
    { id: "upper", label: "One uppercase letter (A–Z)", passed: /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter (a–z)", passed: /[a-z]/.test(password) },
    { id: "digit", label: "One number (0–9)", passed: /[0-9]/.test(password) },
    {
      id: "special",
      label: "One special character (!@#$...)",
      passed: /[^A-Za-z0-9]/.test(password),
    },
  ];

  const score = rules.filter((r) => r.passed).length;
  const strengthLabel: PasswordEvaluation["strengthLabel"] =
    score <= 1
      ? "Too weak"
      : score === 2
        ? "Weak"
        : score === 3
          ? "Fair"
          : score === 4
            ? "Strong"
            : "Very strong";

  return {
    rules,
    score,
    strengthLabel,
    isValid: score === rules.length,
  };
}
