import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { UserDirectory, UserOverview } from "../application/manage-users";

const MAX_USERS = 1000;

const profileSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  role: z.enum(["user", "admin"]),
  is_protected: z.boolean(),
  operator_key_approved: z.boolean(),
});
const notebookSchema = z.object({ id: z.uuid(), owner_id: z.uuid() });
const sourceSchema = z.object({ notebook_id: z.uuid(), size_bytes: z.number() });

function toDate(value: string | undefined): Date | null {
  return value ? new Date(value) : null;
}

// `admin` must be a client with the secret key. It never leaves the server. Only counts and
// sizes are read: no notebook names, no files, no history.
export function createSupabaseUserDirectory(admin: SupabaseClient): UserDirectory {
  async function rows<T>(table: string, columns: string, schema: z.ZodType<T>): Promise<T[]> {
    const { data, error } = await admin.from(table).select(columns);
    if (error) throw new Error(`Reading ${table} failed: ${error.message}`);
    return z.array(schema).parse(data);
  }

  return {
    async list() {
      const [profiles, notebooks, sources, accounts] = await Promise.all([
        rows("profiles", "id, username, role, is_protected, operator_key_approved", profileSchema),
        rows("notebooks", "id, owner_id", notebookSchema),
        rows("sources", "notebook_id, size_bytes", sourceSchema),
        admin.auth.admin.listUsers({ perPage: MAX_USERS }),
      ]);
      if (accounts.error) throw new Error(`Reading accounts failed: ${accounts.error.message}`);

      const ownerOf = new Map(notebooks.map((notebook) => [notebook.id, notebook.owner_id]));
      const bytesByOwner = new Map<string, number>();
      for (const source of sources) {
        const owner = ownerOf.get(source.notebook_id);
        if (owner) bytesByOwner.set(owner, (bytesByOwner.get(owner) ?? 0) + source.size_bytes);
      }
      const lastSignIn = new Map(
        accounts.data.users.map((account) => [account.id, account.last_sign_in_at]),
      );

      return profiles
        .map((profile): UserOverview => ({
          id: profile.id,
          username: profile.username,
          role: profile.role,
          isProtected: profile.is_protected,
          operatorKeyApproved: profile.operator_key_approved,
          notebookCount: notebooks.filter((notebook) => notebook.owner_id === profile.id).length,
          storageBytes: bytesByOwner.get(profile.id) ?? 0,
          lastSignInAt: toDate(lastSignIn.get(profile.id)),
        }))
        .sort((a, b) => a.username.localeCompare(b.username));
    },

    async setOperatorKeyApproved(userId, approved) {
      const { error } = await admin
        .from("profiles")
        .update({ operator_key_approved: approved })
        .eq("id", userId);
      if (error) throw new Error(`Saving the approval failed: ${error.message}`);
    },

    async setProtected(userId, isProtected) {
      const { error } = await admin
        .from("profiles")
        .update({ is_protected: isProtected })
        .eq("id", userId);
      if (error) throw new Error(`Saving the protection failed: ${error.message}`);
    },

    async remove(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw new Error(`Deleting the user failed: ${error.message}`);
    },
  };
}
