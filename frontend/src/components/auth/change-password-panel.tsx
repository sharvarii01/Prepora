"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import { AppButton, DashboardCard } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/auth-context";
import { evaluatePassword } from "@/lib/password-policy";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { changePasswordRequest } from "@/services/auth.service";

export function ChangePasswordPanel() {
  const { user, refreshUser } = useAuth();
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const check = evaluatePassword(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!check.isValid) {
      setError("Please satisfy all password strength requirements.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await changePasswordRequest({
        currentPassword,
        newPassword,
        confirmPassword,
        revokeOtherSessions,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(
        revokeOtherSessions
          ? `Password updated. ${res.data.revokedSessionsCount} other session(s) signed out.`
          : "Password updated successfully."
      );
      toast.success("Password updated successfully.");
      await refreshUser();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Unable to update your password right now."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardCard
      title="Change Password"
      description={
        user
          ? `Last changed: ${formatTimestamp(user.passwordChangedAt)}${
              user.passwordExpiresAt ? ` · Expires: ${formatTimestamp(user.passwordExpiresAt)}` : ""
            }`
          : "Update your account password securely."
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 max-w-lg" noValidate>
        {user?.isPasswordExpired ? (
          <Alert variant="warning">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Password expired</AlertTitle>
            <AlertDescription>
              Your password has passed the configured expiration policy. Please choose a new one.
            </AlertDescription>
          </Alert>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {successMsg ? (
          <Alert variant="success">
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>{successMsg}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="currentPassword">Current password</Label>
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <PasswordStrengthMeter password={newPassword} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmNewPassword">Confirm new password</Label>
          <Input
            id="confirmNewPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </div>

        <div className="flex items-center space-x-2 pt-1">
          <Checkbox
            id="revokeOthers"
            checked={revokeOtherSessions}
            onCheckedChange={(checked) => setRevokeOtherSessions(checked === true)}
          />
          <Label htmlFor="revokeOthers" className="text-sm font-normal text-muted-foreground">
            Sign out all other active devices after updating password
          </Label>
        </div>

        <AppButton
          type="submit"
          loading={isSubmitting}
          loadingText="Updating password..."
          leftIcon={<KeyRound className="h-4 w-4" />}
        >
          Update Password
        </AppButton>
      </form>
    </DashboardCard>
  );
}
