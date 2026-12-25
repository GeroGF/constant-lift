import { getConfig } from "../hevy";

export const siteUrl = () => new URL(getConfig()!.redirectUri).origin;
