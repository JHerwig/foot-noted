import { describe, expect, it, vi } from "vitest";
import { updateEmail, type ProfileDetails, type ProfileGateway } from "./profile";

function profileGateway(
  details: ProfileDetails | null,
  update: "updated" | "unavailable" = "updated",
) {
  const gateway: ProfileGateway = {
    getDetails: vi.fn().mockResolvedValue(details),
    updateEmail: vi.fn().mockResolvedValue(update),
  };
  return gateway;
}

const ordinary: ProfileDetails = { email: null, isProtected: false };
const protectedProfile: ProfileDetails = { email: null, isProtected: true };

describe("updateEmail", () => {
  it("saves a valid address", async () => {
    const profile = profileGateway(ordinary);

    const result = await updateEmail({ email: " Max@Example.com " }, { profile });

    expect(result).toEqual({ status: "updated" });
    expect(profile.updateEmail).toHaveBeenCalledWith("max@example.com");
  });

  it("removes the address when the field is empty", async () => {
    const profile = profileGateway({ email: "max@example.com", isProtected: false });

    expect(await updateEmail({ email: "" }, { profile })).toEqual({ status: "updated" });
    expect(profile.updateEmail).toHaveBeenCalledWith(null);
  });

  it("rejects a malformed address without saving", async () => {
    const profile = profileGateway(ordinary);

    const result = await updateEmail({ email: "not-an-address" }, { profile });

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { email: "Bitte gib eine gültige E-Mail-Adresse ein." },
    });
    expect(profile.updateEmail).not.toHaveBeenCalled();
  });

  it("treats a missing field like an empty one", async () => {
    const profile = profileGateway(ordinary);

    expect(await updateEmail(undefined, { profile })).toEqual({ status: "updated" });
  });

  it("refuses protected accounts without saving", async () => {
    const profile = profileGateway(protectedProfile);

    expect(await updateEmail({ email: "max@example.com" }, { profile })).toEqual({
      status: "protected",
    });
    expect(profile.updateEmail).not.toHaveBeenCalled();
  });

  it("is unavailable without a profile or when saving fails", async () => {
    expect(await updateEmail({ email: "" }, { profile: profileGateway(null) })).toEqual({
      status: "unavailable",
    });
    expect(
      await updateEmail({ email: "" }, { profile: profileGateway(ordinary, "unavailable") }),
    ).toEqual({ status: "unavailable" });
  });
});
