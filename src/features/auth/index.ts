export { login, logout } from "./application/login-logout";
export type { LoginResult } from "./application/login-logout";
export { getCurrentUserId } from "./application/session";
export type { SessionGateway } from "./application/session";
export { authenticate, getCurrentUser } from "./application/authenticate";
export type { CurrentUser, UserRole } from "./application/authenticate";
export { register } from "./application/register";
export { createSupabaseAccountGateway } from "./infrastructure/supabase-account-gateway";
export {
  createSupabasePasswordAuthenticator,
  createSupabaseUserGateway,
} from "./infrastructure/supabase-authenticator";
export { RegisterForm } from "./ui/register-form";
export { createSupabaseSessionGateway } from "./infrastructure/supabase-session-gateway";
export { isSecureRequest, sessionCookieOptions } from "./infrastructure/session-cookies";
export { LoginForm } from "./ui/login-form";
export type { AuthFormState } from "./ui/auth-form-state";
export { LogoutButton } from "./ui/logout-button";
export { checkLoginAttempt, checkRegistrationAttempt } from "./application/rate-limit";
export { clientIpFrom } from "./domain/client-ip";
export { createSupabaseRateLimitStore } from "./infrastructure/supabase-rate-limit-store";
export { rateLimitMessage } from "./ui/rate-limit-message";
export { changePassword, updateEmail } from "./application/profile";
export type { ProfileDetails } from "./application/profile";
export {
  createSupabaseCredentialGateway,
  createSupabaseProfileGateway,
} from "./infrastructure/supabase-profile";
export { EmailForm } from "./ui/email-form";
export { PasswordForm } from "./ui/password-form";
export type { ProfileFormState } from "./ui/profile-form-state";
export { deleteAccount } from "./application/delete-account";
export { createSupabaseAccountRemovalGateway } from "./infrastructure/supabase-account-removal";
export {
  ADMIN_DELETE_REASON,
  DeleteAccountDialog,
  PROTECTED_DELETE_REASON,
} from "./ui/delete-account-dialog";
export { createSessionClient } from "./infrastructure/supabase-session-client";
export type { CookieJar, SupabaseSessionConfig } from "./infrastructure/supabase-session-client";
