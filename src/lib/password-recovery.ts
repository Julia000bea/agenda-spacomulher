// Recovery intent only; Supabase Auth still validates the session and password change.
let recoveryPending = false;

export function recordRecoveryEvent(event: string) {
  if (event === "PASSWORD_RECOVERY") recoveryPending = true;
  if (event === "SIGNED_OUT") recoveryPending = false;
}

export const hasRecoveryIntent = () => recoveryPending;