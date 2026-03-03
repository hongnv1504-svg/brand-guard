/** User profile data passed from the server layout to client components. */
export interface UserProfile {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  role: "owner" | "admin" | "member";
  orgName: string;
  orgId: string;
}
